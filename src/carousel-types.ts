/**
 * GsapSlideCarousel 라이브러리 타입 정의
 */

/**
 * 슬라이드 노출 시 호출되는 콜백. 너비의 50% 이상이 처음 보일 때 슬라이드마다 한 번 호출된다.
 * 1.4.0 과 같이 화면을 채우려고 만든 복제본도 각자 한 번씩 보고한다.
 * @param idx - 슬라이드 인덱스 (복제본 포함, 0 부터. idx % 원본 개수 가 원본 인덱스)
 * @param slide - 그 슬라이드와 같은 내용의 HTMLElement
 */
export type ExposureCallback = (idx: number, slide: HTMLElement) => void;

/**
 * 슬라이드 클릭 시 호출되는 콜백. 복제본을 누르면 원본 인덱스와 누른 복제본 요소를 넘긴다.
 * @param idx - 원본 슬라이드 인덱스
 * @param slide - 누른 슬라이드 HTMLElement (복제본이면 복제본)
 * @param event - 클릭 이벤트
 */
export type ClickCallback = (idx: number, slide: HTMLElement, event: Event) => void;

/**
 * 캐러셀 초기화 완료 시 호출되는 콜백. create() 가 반환된 뒤 비동기로 호출된다.
 */
export type ReadyCallback = () => void;

/**
 * CSS 클래스명 커스터마이징 옵션
 */
export interface ClassNames {
  /** 외부 컨테이너 클래스 (기본: 'gsap-carousel-container') */
  container?: string;
  
  /** 개별 슬라이드 클래스 (기본: 'gsap-carousel-slide') */
  slide?: string;
}

/**
 * GsapSlideCarousel 생성자 옵션
 */
export interface CarouselOptions {
  // ===== 선택 옵션 =====
  
  /** 캐러셀 컨테이너 HTMLElement 또는 CSS 셀렉터 */
  container?: HTMLElement | string;
  
  /** @deprecated containerSelector 대신 container 사용 권장 */
  containerSelector?: string;
  
  /** containerSelector로 여러 요소를 찾았을 때 모두 초기화할지 여부 (기본값: true) */
  multiple?: boolean;
  
  // ===== 기타 옵션 =====
  
  /** 슬라이드 방향 (기본값: 'left') */
  direction?: 'left' | 'right';
  
  /** 슬라이드 자동 이동 속도 (픽셀/초, 기본값: 30) */
  autoSlideSpeed?: number;
  
  /** 슬라이드 하나가 지나가는 시간 (밀리초)
   * autoSlideSpeed와 함께 사용 시 autoSlideSpeed가 우선합니다. 둘 다 없으면 초당 30픽셀로 흐릅니다.
   */
  transitionDuration?: number;
  
  /** 슬라이드 간 간격 (픽셀, 기본값: 16) */
  slideSpace?: number;
  
  /** 슬라이드 자동 복제 및 애니메이션 비활성화 기준 개수 (기본값: 자동 계산)
   * 슬라이드 수가 이 값 이하일 때 복제하지 않고 애니메이션도 멈춥니다.
   * 설정하지 않으면 화면을 채우기 위해 필요한 만큼 자동으로 복제합니다.
   */
  minSlideCount?: number;
  
  /** 컨테이너 너비 기준 회전 여부 (기본값: false)
   * true로 설정하면 슬라이드 전체 너비가 컨테이너보다 좁을 때
   * 한 바퀴 거리를 컨테이너 너비로 하고, 남는 공간은 슬라이드 묶음 뒤에 빈칸으로 둡니다.
   */
  fillContainerWidth?: boolean;
  
  /** 슬라이드 초기 위치 오프셋 (픽셀, 기본값: 0)
   * 슬라이드의 초기 x 위치를 조정합니다.
   * 양수: 오른쪽으로 이동, 음수: 왼쪽으로 이동
   */
  initialOffset?: number;
  
  /** 드래그 기능 활성화 여부 (기본값: true) */
  enableDrag?: boolean;
  
  /** 마우스 호버 시 일시정지 여부 (기본값: true) */
  pauseOnHover?: boolean;
  
  /** 브라우저 탭 숨김 시 일시정지 여부 (기본값: true) */
  pauseOnHidden?: boolean;

  /**
   * 생성 직후 자동 재생 여부 (기본값: true)
   * false 면 pause() 를 부른 상태로 시작한다. 풀리는 조건은 isPaused() 참고.
   * 컨테이너 너비가 0 이라 초기화가 미뤄진 동안 호출한 play()/pause() 도 초기화 후 반영한다.
   */
  autoplay?: boolean;

  /**
   * 드래그를 놓으면 가장 가까운 슬라이드를 initialOffset 위치에 맞춘다 (기본값: true)
   */
  snapOnRelease?: boolean;

  /**
   * 드래그를 놓은 뒤 다시 흐르기까지 기다리는 시간 (ms, 기본값: 2500). 0 이면 바로 흐른다.
   */
  resumeDelay?: number;

  /** 커스텀 클래스명 */
  classNames?: ClassNames;
  
  // ===== 콜백 함수 =====
  
  /** 슬라이드가 화면에 노출될 때 호출 */
  onExpose?: ExposureCallback;
  
  /** 슬라이드 클릭 시 호출 */
  onClick?: ClickCallback;
  
  /** 캐러셀 초기화 완료 시 호출 */
  onReady?: ReadyCallback;
}

/**
 * GsapSlideCarousel 공개 인터페이스
 */
export interface IGsapSlideCarousel {
  /**
   * 애니메이션 재생
   */
  play(): void;
  
  /**
   * 애니메이션 일시정지
   */
  pause(): void;
  
  /**
   * 애니메이션 속도 변경
   * @param duration - 한 슬라이드 전환 시간 (밀리초)
   */
  setSpeed(duration: number): void;
  
  /**
   * 아직 구현되지 않았다. 호출하면 경고만 남긴다.
   * @param index - 원본 슬라이드 인덱스
   * @param animated - 애니메이션 여부 (기본값: true)
   */
  goToSlide(index: number, animated?: boolean): void;
  
  /**
   * 사용자 정지 상태. 호버·탭 숨김·드래그로 잠시 멈춘 것은 포함하지 않는다.
   * pause()·슬라이드 클릭·autoplay: false 로 켜지고, play() 나 (드래그할 수 있을 때) 컨테이너를 눌렀다 떼면 꺼진다.
   */
  isPaused(): boolean;
  
  /**
   * 현재 화면에 보이는 슬라이드 인덱스 가져오기
   * @returns 너비의 50% 이상 보이는 슬라이드 인덱스 배열. onExpose 의 idx 와 같은 번호 (복제본 포함)
   */
  getVisibleSlides(): number[];
  
  /**
   * 리소스 정리 및 이벤트 리스너 제거
   */
  destroy(): void;
}

/**
 * 캐러셀 생성자 인터페이스 (정적 메서드 포함)
 */
