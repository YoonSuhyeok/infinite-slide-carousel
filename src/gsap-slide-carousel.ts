import type {
  CarouselOptions,
  IGsapSlideCarousel,
  ExposureCallback,
  ClickCallback,
  ReadyCallback
} from "./carousel-types";

type PauseReason = 'user' | 'drag' | 'hover' | 'hidden' | 'hold';

interface Layout {
  view: number;
  width: number;
  stride: number;
  loop: number;
  start: number;
}

interface Drag {
  pointerId: number;
  startX: number;
  startTravel: number;
  moved: boolean;
}

const DRAG_THRESHOLD = 5;
const SNAP_DURATION = 300;
const EXPOSURE_INTERVAL = 100;
/** currentTime 이 음수가 되지 않도록 앞에 깔아 두는 바퀴 수 (드래그로 뒤로 가도 양수 유지) */
const TRAVEL_BIAS = 10000;

const translateX = (x: number) => `translate3d(${x}px, 0px, 0px)`;
const wrap = (phase: number) => phase - Math.floor(phase);

const instances = new WeakMap<HTMLElement, GsapSlideCarousel>();

/**
 * 무한 슬라이드 캐러셀.
 * 슬라이드를 트랙 하나에 담고 트랙만 Web Animations API 로 움직인다. 매 프레임 JS 를 돌리지 않는다.
 * 이름은 1.4.0 까지 GSAP 을 쓰던 시절과의 호환을 위해 유지한다.
 *
 * @example
 * ```typescript
 * import GsapSlideCarousel from 'infinite-slide-carousel';
 * import 'infinite-slide-carousel/styles';
 *
 * const carousel = GsapSlideCarousel.create({
 *   container: '#my-carousel',
 *   multiple: false,
 *   transitionDuration: 3000,
 *   direction: 'left'
 * });
 * ```
 */
class GsapSlideCarousel implements IGsapSlideCarousel {
  private readonly container: HTMLElement;
  private readonly slideClass: string;
  private readonly originals: HTMLElement[];
  private readonly originalStyles: Array<string | null>;
  private readonly track: HTMLElement | null = null;
  private readonly frozen: boolean;
  private readonly minSlideCount?: number;

  private readonly direction: 'left' | 'right';
  private autoSlideSpeed?: number;
  private transitionDuration?: number;
  private readonly slideSpace: number;
  private readonly fillContainerWidth: boolean;
  private readonly initialOffset: number;
  private readonly snapOnRelease: boolean;
  private readonly resumeDelay: number;

  private readonly onExpose?: ExposureCallback;
  private readonly onClick?: ClickCallback;
  private readonly onReady?: ReadyCallback;

  private layout: Layout | null = null;
  private animation: Animation | null = null;
  private duration = 0;
  private staticTravel = 0;
  private readonly pauseReasons = new Set<PauseReason>();
  private readonly exposed = new Set<number>();
  private exposureTimer: ReturnType<typeof setInterval> | null = null;
  private drag: Drag | null = null;
  private snapFrame = 0;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressClick = false;
  private cleanups: Array<() => void> = [];
  private destroyed = false;

  private constructor(container: HTMLElement, options: CarouselOptions = {}) {
    instances.get(container)?.destroy();
    instances.set(container, this);
    this.container = container;
    this.direction = options.direction ?? 'left';
    this.autoSlideSpeed = options.autoSlideSpeed;
    this.transitionDuration = options.transitionDuration;
    this.slideSpace = options.slideSpace ?? 16;
    this.fillContainerWidth = options.fillContainerWidth ?? false;
    this.initialOffset = options.initialOffset ?? 0;
    this.snapOnRelease = options.snapOnRelease ?? true;
    this.resumeDelay = Math.max(0, options.resumeDelay ?? 2500);
    this.onExpose = options.onExpose;
    this.onClick = options.onClick;
    this.onReady = options.onReady;

    this.slideClass = options.classNames?.slide ?? 'gsap-carousel-slide';
    this.originals = Array.from(container.querySelectorAll<HTMLElement>(`.${this.slideClass}`));
    this.originalStyles = this.originals.map((slide) => slide.getAttribute('style'));
    const minSlideCount = options.minSlideCount;
    this.minSlideCount = minSlideCount;
    this.frozen = minSlideCount !== undefined && minSlideCount > 0 && this.originals.length <= minSlideCount;

    if (options.autoplay === false) this.pauseReasons.add('user');

    if (this.originals.length > 0) {
      this.track = document.createElement('div');
      this.track.className = 'gsap-carousel-track';
      this.track.style.cssText =
        'display:flex;align-items:flex-start;width:max-content;touch-action:pan-y;user-select:none;-webkit-user-select:none';
      const group = this.createGroup();
      this.originals[0].before(this.track);
      this.track.append(group);
      this.originals.forEach((slide, i) => {
        slide.setAttribute('style', `${this.originalStyles[i] ?? ''};position:relative`);
        group.append(slide);
      });
    }

    this.addEventListeners(options);
    this.relayout();
    if (!this.track) queueMicrotask(() => this.notifyReady());
  }

  // ===== Private Methods =====

  private listen(target: EventTarget, type: string, handler: (e: any) => void) {
    target.addEventListener(type, handler);
    this.cleanups.push(() => target.removeEventListener(type, handler));
  }

  private createGroup(): HTMLElement {
    const group = document.createElement('div');
    group.className = 'gsap-carousel-group';
    group.style.cssText = `display:grid;grid-auto-flow:column;align-items:start;flex:none;column-gap:${this.slideSpace}px`;
    return group;
  }

  private notifyReady() {
    if (!this.destroyed) this.onReady?.();
  }

  private readLayout(): Layout | null {
    const view = this.container.clientWidth;
    const width = this.originals[0].getBoundingClientRect().width;
    const stride = width + this.slideSpace;
    if (view <= 0 || width <= 0 || stride <= 0) return null;
    const n = this.originals.length;
    const loop = this.fillContainerWidth ? Math.max(n * stride, view) : n * stride;
    const lead = loop - (n - 1) * stride - width;
    const start = this.initialOffset - loop * Math.ceil((this.initialOffset - lead) / loop);
    return { view, width, stride, loop, start };
  }

  private relayout() {
    if (!this.track || this.destroyed) return;
    const layout = this.readLayout();
    const previous = this.layout;
    if (!layout || (previous && previous.view === layout.view && previous.width === layout.width)) return;
    const travel = this.travel();
    this.layout = layout;
    this.renderGroups();
    this.startMotion(travel);
    if (!previous) queueMicrotask(() => this.notifyReady());
  }

  private renderGroups() {
    const track = this.track!;
    const { view, width, stride, loop, start } = this.layout!;
    const n = this.originals.length;
    let count = n;
    if (!this.frozen) {
      while (start - loop + Math.floor(count / n) * loop + (count % n) * stride < view) count++;
    }
    while (track.children.length > 1) track.lastElementChild!.remove();
    for (let first = n; first < count; first += n) {
      const group = this.createGroup();
      group.setAttribute('aria-hidden', 'true');
      for (let k = first; k < Math.min(first + n, count); k++) {
        group.append(this.originals[k - first].cloneNode(true));
      }
      track.append(group);
    }
    for (const group of Array.from(track.children) as HTMLElement[]) {
      group.style.gridAutoColumns = `${width}px`;
      group.style.width = `${loop}px`;
    }
  }

  private pxPerMs(): number {
    if (this.autoSlideSpeed !== undefined) return this.autoSlideSpeed / 1000;
    if (this.transitionDuration !== undefined) return this.layout!.stride / this.transitionDuration;
    return 30 / 1000;
  }

  private startMotion(travel: number) {
    this.animation?.cancel();
    this.animation = null;
    const track = this.track!;
    if (this.frozen) {
      track.style.transform = translateX(this.initialOffset);
    } else {
      const { loop, start } = this.layout!;
      this.duration = loop / this.pxPerMs();
      if (typeof track.animate === 'function' && Number.isFinite(this.duration) && this.duration > 0) {
        const head = { transform: translateX(start) };
        const tail = { transform: translateX(start - loop) };
        this.animation = track.animate(this.direction === 'left' ? [head, tail] : [tail, head], {
          duration: this.duration,
          iterations: Infinity,
          easing: 'linear',
        });
      }
      this.setTravel(travel);
    }
    this.sync();
  }

  private travel(): number {
    if (!this.animation) return this.staticTravel;
    return Number(this.animation.currentTime ?? 0) / this.duration - TRAVEL_BIAS;
  }

  private setTravel(travel: number) {
    if (this.animation) {
      this.animation.currentTime = (travel + TRAVEL_BIAS) * this.duration;
    } else {
      this.staticTravel = travel;
      this.track!.style.transform = translateX(this.trackX(wrap(travel)));
    }
  }


  private trackX(phase: number): number {
    if (this.frozen) return this.initialOffset;
    const { loop, start } = this.layout!;
    return this.direction === 'left' ? start - phase * loop : start - loop + phase * loop;
  }

  private setPauseReason(reason: PauseReason, on: boolean) {
    if (on) this.pauseReasons.add(reason);
    else this.pauseReasons.delete(reason);
    this.sync();
  }

  private sync() {
    const running = this.pauseReasons.size === 0;
    if (this.animation) {
      if (running) this.animation.play();
      else this.animation.pause();
    }
    this.reportExposure();
    const tracking = running && this.animation !== null && this.onExpose !== undefined
      && this.exposed.size < this.legacyCount();
    if (tracking && !this.exposureTimer) {
      this.exposureTimer = setInterval(() => this.reportExposure(), EXPOSURE_INTERVAL);
    } else if (!tracking) {
      this.stopExposureTimer();
    }
  }

  private stopExposureTimer() {
    if (this.exposureTimer) {
      clearInterval(this.exposureTimer);
      this.exposureTimer = null;
    }
  }

  private legacyCount(): number {
    const n = this.originals.length;
    const layout = this.layout;
    if (!layout || this.frozen) return n;
    const autoMin = Math.ceil(layout.view / layout.stride) + 2;
    const duplicate = this.minSlideCount === undefined ? n < autoMin : n > this.minSlideCount && n < autoMin;
    return duplicate ? n * Math.ceil(autoMin / n) : n;
  }

  private visibleIndices(): number[] {
    const layout = this.layout;
    if (!layout) return [];
    const { view, width, stride, loop } = layout;
    const visible: number[] = [];
    const overlaps = (x: number) => Math.min(view, x + width) - Math.max(0, x) >= width / 2;
    if (this.frozen) {
      const x = this.trackX(0);
      this.originals.forEach((_, i) => { if (overlaps(x + i * stride)) visible.push(i); });
      return visible;
    }
    const total = this.legacyCount();
    const distance = this.fillContainerWidth && total * stride < view ? view : total * stride;
    const moved = this.travel() * loop;
    for (let j = 0; j < total; j++) {
      let x = this.direction === 'left'
        ? this.initialOffset + j * stride - moved
        : -distance + this.initialOffset + j * stride + moved;
      if (x < -stride) x = ((x % distance) + distance) % distance;
      else if (x > distance - stride) x = x % distance;
      if (overlaps(x)) visible.push(j);
    }
    return visible;
  }

  private legacySlide(j: number): HTMLElement {
    const n = this.originals.length;
    const i = j % n;
    if (j < n || !this.track) return this.originals[i];
    const groups = this.track.children;
    const group = groups[Math.min(groups.length - 1, Math.floor(j / n))] as HTMLElement;
    return (group.children[i] as HTMLElement) ?? this.originals[i];
  }

  private reportExposure() {
    if (!this.onExpose) return;
    for (const j of this.visibleIndices()) {
      if (this.exposed.has(j)) continue;
      this.exposed.add(j);
      this.onExpose(j, this.legacySlide(j));
    }
    if (this.exposed.size >= this.legacyCount()) this.stopExposureTimer();
  }

  private slideAt(e: MouseEvent): { originalIndex: number; element: HTMLElement } | null {
    const target = e.target instanceof Element ? e.target : null;
    const slide = target?.closest<HTMLElement>(`.${this.slideClass}`);
    if (slide && this.track?.contains(slide)) {
      const group = slide.parentElement!;
      return { originalIndex: Array.prototype.indexOf.call(group.children, slide), element: slide };
    }
    const index = this.slideIndexAt(e);
    return index < 0 ? null : { originalIndex: index, element: this.originals[index] };
  }

  private slideIndexAt(e: MouseEvent): number {
    if (!this.layout || !this.track) return -1;
    const { width, stride, loop } = this.layout;
    let x = e.clientX - this.track.getBoundingClientRect().left;
    if (!this.frozen) x -= loop * Math.floor(x / loop);
    const i = Math.floor(x / stride);
    return i >= 0 && i < this.originals.length && x - i * stride < width ? i : -1;
  }

  private handleClick = (e: MouseEvent) => {
    if (this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    const hit = this.slideAt(e);
    if (!hit) return;
    this.onClick?.(hit.originalIndex, hit.element, e);
    this.pause();
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (!this.layout || this.frozen || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.cancelRelease();
    this.drag = { pointerId: e.pointerId, startX: e.clientX, startTravel: this.travel(), moved: false };
    this.suppressClick = false;
    this.setPauseReason('drag', true);
  };

  private handlePointerMove = (e: PointerEvent) => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      drag.moved = true;
      // 탭은 원래 대상에 클릭이 가도록 두고, 드래그로 판정된 뒤에만 포인터를 붙잡는다
      this.container.setPointerCapture(e.pointerId);
    }
    this.setTravel(drag.startTravel + (this.direction === 'left' ? -dx : dx) / this.layout!.loop);
    this.reportExposure();
  };

  private handlePointerEnd = (e: PointerEvent) => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    this.drag = null;
    this.suppressClick = drag.moved;
    this.pauseReasons.delete('user');
    if (drag.moved) this.release();
    this.setPauseReason('drag', false);
  };

  private nearestSnapPhase(phase: number): number {
    const { stride, loop } = this.layout!;
    let best = phase;
    let bestDistance = Infinity;
    for (let j = 0; j <= this.originals.length; j++) {
      const candidate = wrap((this.direction === 'left' ? j : -j) * stride / loop);
      const d = Math.abs(candidate - phase);
      const distance = Math.min(d, 1 - d);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = candidate;
      }
    }
    return best;
  }

  private release() {
    if (!this.layout) return;
    if (this.resumeDelay > 0) {
      this.pauseReasons.add('hold');
      this.holdTimer = setTimeout(() => {
        this.holdTimer = null;
        this.setPauseReason('hold', false);
      }, Math.max(this.resumeDelay, this.snapOnRelease ? SNAP_DURATION : 0));
    }
    if (!this.snapOnRelease) return;
    const fromTravel = this.travel();
    const from = wrap(fromTravel);
    const target = this.nearestSnapPhase(from);
    let delta = target - from;
    if (delta > 0.5) delta -= 1;
    if (delta < -0.5) delta += 1;
    if (Math.abs(delta) < 1e-6) return;
    const begin = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - begin) / SNAP_DURATION);
      const eased = 1 - Math.pow(1 - t, 3);
      this.setTravel(fromTravel + delta * eased);
      if (t < 1) {
        this.snapFrame = requestAnimationFrame(step);
      } else {
        this.snapFrame = 0;
        this.reportExposure();
      }
    };
    this.snapFrame = requestAnimationFrame(step);
  }

  private cancelRelease() {
    if (this.snapFrame) cancelAnimationFrame(this.snapFrame);
    this.snapFrame = 0;
    if (this.holdTimer) clearTimeout(this.holdTimer);
    this.holdTimer = null;
    this.pauseReasons.delete('hold');
  }

  private addEventListeners(options: CarouselOptions) {
    const container = this.container;
    this.listen(container, 'click', this.handleClick);

    if (options.enableDrag ?? true) {
      this.listen(container, 'pointerdown', this.handlePointerDown);
      this.listen(container, 'pointermove', this.handlePointerMove);
      this.listen(container, 'pointerup', this.handlePointerEnd);
      this.listen(container, 'pointercancel', this.handlePointerEnd);
      // 붙잡기 전(5px 이내)에 마우스가 컨테이너를 벗어나면 pointerup 을 받을 수 없다
      this.listen(container, 'pointerleave', this.handlePointerEnd);
      this.listen(container, 'dragstart', (e: DragEvent) => e.preventDefault());
    }

    if (options.pauseOnHover ?? true) {
      this.listen(container, 'pointerenter', (e: PointerEvent) => {
        if (e.pointerType === 'mouse') this.setPauseReason('hover', true);
      });
      this.listen(container, 'pointerleave', () => this.setPauseReason('hover', false));
    }

    if (options.pauseOnHidden ?? true) {
      if (document.hidden) this.pauseReasons.add('hidden');
      this.listen(document, 'visibilitychange', () => this.setPauseReason('hidden', document.hidden));
    }

    if (this.track && typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.relayout());
      observer.observe(container);
      observer.observe(this.originals[0]);
      this.cleanups.push(() => observer.disconnect());
    }
  }

  // ===== Static Methods =====

  /**
   * 캐러셀 생성 팩토리 메서드
   * containerSelector로 여러 요소를 찾으면 자동으로 모두 초기화합니다.
   * @param options 캐러셀 옵션
   * @returns 단일 인스턴스 또는 인스턴스 배열
   */
  public static create(options: CarouselOptions = {}): GsapSlideCarousel | GsapSlideCarousel[] {
    const multiple = options.multiple ?? true;
    const target = options.container || options.containerSelector || '.gsap-carousel-container';
    let containers: HTMLElement[] = [];
    if (typeof target !== 'string') {
      containers = [target];
    } else if (multiple) {
      containers = Array.from(document.querySelectorAll<HTMLElement>(target));
    } else {
      const el = document.querySelector<HTMLElement>(target);
      if (el) containers = [el];
    }

    if (containers.length === 0) {
      throw new Error('Container element(s) not found');
    }

    const instances: GsapSlideCarousel[] = [];
    for (const container of containers) {
      try {
        instances.push(new GsapSlideCarousel(container, options));
      } catch (error) {
        console.error('Failed to initialize carousel for container:', container, error);
      }
    }

    if (instances.length === 0) {
      throw new Error('Failed to initialize any carousel');
    }

    return instances.length === 1 ? instances[0] : instances;
  }

  /**
   * 페이지의 모든 캐러셀을 자동으로 초기화합니다.
   * @param selector 캐러셀 컨테이너를 찾을 선택자 (기본값: '.gsap-carousel-container')
   * @param defaultOptions 모든 캐러셀에 적용할 기본 옵션
   * @returns 생성된 캐러셀 인스턴스 배열
   */
  public static initAll(
    selector: string = '.gsap-carousel-container',
    defaultOptions: Omit<CarouselOptions, 'container' | 'containerSelector'> = {}
  ): GsapSlideCarousel[] {
    const result = GsapSlideCarousel.create({
      ...defaultOptions,
      containerSelector: selector,
      multiple: true
    });
    return Array.isArray(result) ? result : [result];
  }

  // ===== Public Methods =====

  public play(): void {
    this.cancelRelease();
    this.setPauseReason('user', false);
  }

  public pause(): void {
    this.setPauseReason('user', true);
  }

  /** @param duration 슬라이드 하나가 지나가는 시간 (ms) */
  public setSpeed(duration: number): void {
    if (duration <= 0) {
      console.warn('Duration must be greater than 0');
      return;
    }
    this.transitionDuration = duration;
    this.autoSlideSpeed = undefined;
    if (this.layout) this.startMotion(this.travel());
  }

  public goToSlide(index: number, _animated: boolean = true): void {
    if (index < 0 || index >= this.originals.length) {
      console.warn('Invalid slide index');
      return;
    }
    console.warn('goToSlide not yet implemented');
  }

  /**
   * 사용자 정지 상태. 호버·탭 숨김·드래그로 잠시 멈춘 것은 포함하지 않는다.
   * pause()·슬라이드 클릭·autoplay: false 로 켜지고, play() 나 (드래그할 수 있을 때) 컨테이너를 눌렀다 떼면 꺼진다.
   */
  public isPaused(): boolean {
    return this.pauseReasons.has('user');
  }

  public getVisibleSlides(): number[] {
    return this.visibleIndices();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (instances.get(this.container) === this) instances.delete(this.container);
    this.cancelRelease();
    this.animation?.cancel();
    this.animation = null;
    this.stopExposureTimer();
    this.cleanups.forEach((cleanup) => cleanup());
    this.cleanups = [];
    this.drag = null;
    this.layout = null;
    if (this.track) {
      this.track.replaceWith(...this.originals);
      this.originals.forEach((slide, i) => {
        const style = this.originalStyles[i];
        if (style === null) slide.removeAttribute('style');
        else slide.setAttribute('style', style);
      });
    }
  }
}

export default GsapSlideCarousel;
