# infinite-slide-carousel

의존성 없는 무한 슬라이드 캐러셀 라이브러리 (Web Animations API)

## 특징

- 슬라이드를 트랙 하나에 담고 트랙만 Web Animations API 로 움직입니다. 매 프레임 JS 를 돌리지 않아 메인 스레드가 바빠도 끊기지 않습니다.
- 무한 루프 슬라이드 (좌/우 방향 선택 가능)
- 마우스/터치 드래그 지원 (Pointer Events)
- 컨테이너·슬라이드 크기가 바뀌면 위치를 유지한 채 다시 맞춥니다 (ResizeObserver)
- 탭 숨김 시 자동 정지
- TypeScript 타입 정의 포함
- 의존성 없음 (1.4.0 까지 필요하던 GSAP 은 더 이상 필요하지 않습니다)

## 설치

### NPM으로 설치

```bash
npm install infinite-slide-carousel
# or
pnpm add infinite-slide-carousel
# or
yarn add infinite-slide-carousel
```

### CDN으로 사용

빌드 도구 없이 바로 사용할 수 있습니다.

#### unpkg 사용 (UMD)

```html
<!-- CSS (라이브러리 제공) -->
<link rel="stylesheet" href="https://unpkg.com/infinite-slide-carousel@latest/dist/lib/infinite-slide-carousel.css">

<!-- Carousel 라이브러리 -->
<script src="https://unpkg.com/infinite-slide-carousel@latest/dist/lib/gsap-slide-carousel.umd.js"></script>

<!-- HTML 구조 -->
<div class="gsap-carousel-container">
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px; background: #f0f0f0;">Slide 1</div>
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px; background: #e0e0e0;">Slide 2</div>
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px; background: #d0d0d0;">Slide 3</div>
</div>

<script>
  // 전역 변수 GsapSlideCarousel.default로 접근
  const carousel = GsapSlideCarousel.default.create({
    container: '.gsap-carousel-container',
    transitionDuration: 3000,  // 한 슬라이드에 3초
    slideSpace: 20
  });
</script>
```

#### jsDelivr 사용

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/infinite-slide-carousel@latest/dist/lib/infinite-slide-carousel.css">
<script src="https://cdn.jsdelivr.net/npm/infinite-slide-carousel@latest/dist/lib/gsap-slide-carousel.umd.js"></script>
```

#### ESM 모듈 사용

```html
<link rel="stylesheet" href="https://unpkg.com/infinite-slide-carousel@latest/dist/lib/infinite-slide-carousel.css">

<div class="gsap-carousel-container">
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px;">Slide 1</div>
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px;">Slide 2</div>
  <div class="gsap-carousel-slide" style="width: 300px; height: 200px;">Slide 3</div>
</div>

<script type="module">
  import GsapSlideCarousel from 'https://unpkg.com/infinite-slide-carousel@latest/dist/lib/gsap-slide-carousel.es.js';

  const carousel = GsapSlideCarousel.create({
    container: '.gsap-carousel-container',
    transitionDuration: 2000,  // 한 슬라이드에 2초
    slideSpace: 20
  });
</script>
```

#### 특정 버전 사용 (권장)

프로덕션에서는 `@latest` 대신 특정 버전을 명시하는 것을 권장합니다:

```html
<script src="https://unpkg.com/infinite-slide-carousel@1.5.0/dist/lib/gsap-slide-carousel.umd.js"></script>
```

## 사용법

### 기본 사용 (CSS 포함)

```typescript
import GsapSlideCarousel from 'infinite-slide-carousel';
import 'infinite-slide-carousel/styles';  // 기본 CSS 스타일

// 컨테이너 선택자로 초기화
const carousel = GsapSlideCarousel.create({
  container: '.gsap-carousel-container',
  transitionDuration: 3000,  // 한 슬라이드에 3초
  direction: 'left'
});

// 또는 Element 직접 전달
const element = document.getElementById('my-carousel');
const carousel2 = GsapSlideCarousel.create({
  container: element,
  transitionDuration: 2000,  // 한 슬라이드에 2초
  direction: 'right'
});
```

### HTML 구조

#### 방법 1: 라이브러리 CSS 사용 (권장)

```html
<div class="gsap-carousel-container">
  <div class="gsap-carousel-slide">Slide 1</div>
  <div class="gsap-carousel-slide">Slide 2</div>
  <div class="gsap-carousel-slide">Slide 3</div>
</div>

<style>
  .gsap-carousel-slide {
    width: 300px;   /* 슬라이드 너비 (필수) */
    height: 200px;  /* 슬라이드 높이 */
    background: #f0f0f0;
    border-radius: 8px;
  }
</style>
```

캐러셀은 컨테이너 안에 트랙(`.gsap-carousel-track`)을 만들어 슬라이드를 옮겨 담고, 화면을 채우는 데 필요한 만큼
복제본(`aria-hidden`)을 덧붙입니다. 복제본도 원본처럼 클릭됩니다. 컨테이너 높이는 가장 높은 슬라이드에 맞춰 레이아웃으로 정해집니다.
`destroy()` 하면 트랙과 복제본을 지우고 슬라이드를 원래 자리로 되돌립니다.

#### 방법 2: CSS 없이 사용

라이브러리 CSS를 사용하지 않는 경우, 컨테이너에 다음 CSS를 직접 작성해야 합니다.
트랙과 슬라이드 배치는 JS 가 inline 스타일로 처리합니다.

```html
<div class="my-carousel">
  <div class="my-slide">Slide 1</div>
  <div class="my-slide">Slide 2</div>
  <div class="my-slide">Slide 3</div>
</div>

<style>
  .my-carousel {
    position: relative;      /* 필수 */
    overflow: hidden;        /* 필수 */
    width: 100%;
    touch-action: pan-y;     /* 가로 드래그는 캐러셀이, 세로 스크롤은 브라우저가 */
  }

  .my-slide {
    width: 300px;            /* 필수 - 고정 너비 지정 */
    height: 200px;
    background: #f0f0f0;
    border-radius: 8px;
  }
</style>

<script>
  const carousel = GsapSlideCarousel.create({
    container: '.my-carousel',
    classNames: {
      container: 'my-carousel',  /* 커스텀 클래스명 */
      slide: 'my-slide'          /* 커스텀 클래스명 */
    },
    slideSpace: 20,
    transitionDuration: 2000  // 한 슬라이드에 2초
  });
</script>
```

**중요 사항:**
1. **슬라이드 너비**: 모든 슬라이드에 같은 고정 `width` 값 지정 (예: `300px`, `50vw`). 간격은 `slideSpace` 옵션으로 정합니다.
   - `width: 100%` 또는 `auto` 사용 불가
2. **컨테이너**: `position: relative`, `overflow: hidden` 필수. 가로 padding 은 두지 마세요.
3. **슬라이드 position**: 슬라이드에는 `position: relative` 가 inline 으로 들어갑니다 (1.4.0 의 `position: absolute` 는 더 이상 필요 없습니다).

### 옵션

```typescript
interface CarouselOptions {
  /** 컨테이너 HTMLElement 또는 CSS 셀렉터 */
  container?: HTMLElement | string;

  /** container 셀렉터로 여러 요소를 찾았을 때 모두 초기화할지 여부 (기본값: true) */
  multiple?: boolean;

  /** 슬라이드 방향 (기본값: 'left') */
  direction?: 'left' | 'right';

  /** 이동 속도 (px/초). transitionDuration 보다 우선 */
  autoSlideSpeed?: number;

  /** 한 슬라이드가 지나가는 시간 (밀리초). 둘 다 없으면 30px/초 */
  transitionDuration?: number;

  /** 슬라이드 간 간격 (픽셀, 기본값: 16) */
  slideSpace?: number;

  /** 슬라이드 수가 이 값 이하이면 복제하지 않고 움직이지 않음 */
  minSlideCount?: number;

  /** true 이고 슬라이드 전체 너비가 컨테이너보다 좁으면 한 바퀴 거리를 컨테이너 너비로 (기본값: false) */
  fillContainerWidth?: boolean;

  /** 첫 슬라이드의 시작 x 위치 (픽셀, 기본값: 0) */
  initialOffset?: number;

  /** 드래그 기능 활성화 여부 (기본값: true) */
  enableDrag?: boolean;

  /** 마우스 호버 시 일시정지 여부 (기본값: true, 터치에는 반응하지 않음) */
  pauseOnHover?: boolean;

  /** 탭 숨김 시 일시정지 여부 (기본값: true) */
  pauseOnHidden?: boolean;

  /**
   * 생성 직후 자동 재생 여부 (기본값: true, 1.5.0+)
   * false 면 정지로 시작한다. 초기화 전에 호출한 play()/pause() 도 초기화 후 반영된다.
   */
  autoplay?: boolean;

  /** 드래그를 놓으면 가장 가까운 슬라이드를 initialOffset 위치에 맞춘다 (기본값: true, 1.5.0+) */
  snapOnRelease?: boolean;

  /** 드래그를 놓은 뒤 다시 흐르기까지 멈춰 있는 시간 (ms, 기본값: 2500, 1.5.0+). 0 이면 바로 흐른다 */
  resumeDelay?: number;

  /** 커스텀 클래스명 */
  classNames?: {
    container?: string;
    slide?: string;
  };

  /** 너비의 50% 이상이 처음 보일 때 슬라이드마다 한 번. 화면을 채우려고 만든 복제본도 각자 한 번씩 보고한다 (idx % 원본 개수 = 원본 인덱스) */
  onExpose?: (index: number, slide: HTMLElement) => void;
  /** 슬라이드 클릭 (5px 넘게 드래그한 뒤의 클릭은 제외). 원본 인덱스와 누른 요소(복제본이면 복제본)를 넘기고, 호출 뒤 캐러셀은 pause() 된다 */
  onClick?: (index: number, slide: HTMLElement, event: Event) => void;
  /** 첫 측정이 끝나면 호출. create() 가 반환된 뒤 비동기로 호출되므로 반환값을 써도 된다 */
  onReady?: () => void;
}
```

### API 메서드

#### 정적 메서드

```typescript
// 캐러셀 생성 및 초기화
const carousel = GsapSlideCarousel.create({
  container: '.gsap-carousel-container',
  transitionDuration: 3000,  // 한 슬라이드에 3초
  direction: 'left'
});
```

#### 인스턴스 메서드

```typescript
// 재생
carousel.play();

// 일시정지
carousel.pause();

// 속도 변경 (ms 단위). 현재 위치는 유지
carousel.setSpeed(5000);  // 한 슬라이드에 5초

// 일시정지 상태 확인 (play()/pause() 로 정한 상태. 드래그·호버·탭 숨김·동작 줄이기로 잠시 멈춘 것은 포함하지 않음)
// 사용자가 pause() 한 상태는 탭 복귀·드래그 종료·마우스 이탈로 풀리지 않는다 (1.5.0+)
const paused = carousel.isPaused();

// 현재 50% 이상 보이는 원본 슬라이드 인덱스
const visible = carousel.getVisibleSlides();

// 정리: 애니메이션·리스너·타이머를 정리하고 DOM 을 원래대로 되돌림
carousel.destroy();
```

### CSS 커스터마이징

페이드 효과 추가:

```html
<div class="my-carousel fade-edges">
  <!-- ... -->
</div>
```

## 예제

### 왼쪽 방향 슬라이드

```typescript
const carousel = GsapSlideCarousel.create({
  container: '.carousel-container',
  direction: 'left',
  transitionDuration: 3000,  // 한 슬라이드에 3초
  slideSpace: 20,
  pauseOnHover: true,
  enableDrag: true
});
```

### 오른쪽 방향 슬라이드

```typescript
const carousel = GsapSlideCarousel.create({
  container: '.carousel-container',
  direction: 'right',
  transitionDuration: 3000,  // 한 슬라이드에 3초
  slideSpace: 20,
  pauseOnHover: true,
  enableDrag: true
});
```

### 이벤트 콜백

```typescript
const carousel = GsapSlideCarousel.create({
  container: '.carousel-container',
  transitionDuration: 2000,  // 한 슬라이드에 2초
  slideSpace: 30,
  onExpose: (index, slide) => {
    console.log(`Slide ${index} is now visible`);
  },
  onClick: (index, slide, event) => {
    console.log(`Clicked on slide ${index}`);
  },
  onReady: () => {
    console.log('Carousel ready!');
  }
});
```

### 커스텀 클래스명

```typescript
const carousel = GsapSlideCarousel.create({
  container: '.product-slider',
  classNames: {
    container: 'custom-container',
    slide: 'custom-slide'
  }
});
```

## 성능

1.5.0 은 트랙 하나에 Web Animations API 애니메이션 하나만 겁니다. transform 애니메이션이라 합성(compositor) 단계에서 돌고,
노출 확인은 100ms 주기로 위치를 계산만 하며(1.4.0 과 같은 순서·인덱스로 보고) 모든 슬라이드가 한 번씩 노출되면 멈춥니다.

재생 중 메인 스레드 시간 (headless Chromium, 120px 슬라이드 6개, 5초 측정, 5회 중앙값):

| 지표 (ms/초) | 1.4.0 (GSAP) | 1.5.0 |
|------|-----------|--------|
| 전체 task | 14.8 | 0.67 |
| 스크립트 | 4.0 | 0.12 |
| 스타일 계산 | 2.4 | 0.01 |

## 브라우저 지원

- Chrome / Android WebView, Safari, Firefox, Edge 최신 버전
- `Element.animate` 가 없으면 움직이지 않고 정지 화면으로 그리며, 드래그는 동작합니다.

## 개발 & 빌드

```bash
# 개발 서버 실행
pnpm dev

# 라이브러리 빌드
pnpm build

# TypeScript 타입 체크
pnpm lint
```

## 라이센스

MIT License - 자유롭게 사용, 수정, 배포할 수 있습니다.

## 개발자

YoonSuhyeok

## 저장소

[GitHub: gsap-slide](https://github.com/YoonSuhyeok/gsap-slide)
