// 게임 전체 공용 상수 — 클라이언트·서버·봇이 함께 사용 (Three.js 의존 없음)
// 단위: 미터, 초, 라디안(각도 상수는 이름에 DEG 표시)

export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;

export const PLAYER = {
  RADIUS: 0.35,          // 충돌 상자 반폭 (가로·세로 0.7m)
  HEIGHT_STAND: 1.75,
  HEIGHT_CROUCH: 1.15,
  EYE_STAND: 1.6,
  EYE_CROUCH: 1.05,
  CROUCH_RATE: 7,        // 앉기/일어서기 속도 (1/s, 약 0.14초)
  STEP_HEIGHT: 0.45,     // 자동으로 올라가는 턱 높이
  // 공중 모서리 잡기: 점프 중 벽에 붙었을 때 발보다 MANTLE_RISE 이내 위에 윗면이 있으면 올라선다.
  // 단, 도약한 바닥 기준 MANTLE_MAX 를 넘는 높이(1.6m 담장·컨테이너)는 못 넘는다.
  MANTLE_RISE: 0.55,
  MANTLE_MAX: 1.45,
  MAX_HP: 100,
};

export const MOVE = {
  RUN: 5.0,
  WALK: 2.6,
  CROUCH: 1.8,
  GROUND_ACCEL: 45,      // 지면 가속 (m/s²) — 0→5m/s 약 0.11초
  GROUND_DECEL: 38,      // 키를 놓았을 때 감속
  AIR_ACCEL: 9,          // 공중 방향 전환
  GRAVITY: 20,
  JUMP_VELOCITY: 7.2,    // 30Hz 틱 계산 기준 점프 높이 ≈ 1.2m, 체공 ≈ 0.72초 (상자·낮은 벽 1.1~1.4m 를 모서리 잡기와 함께 넘음)
  MAX_FALL: 30,
  FALL_DMG_SPEED: 12.65, // 4m 낙하 시 착지 속도. 이보다 빠르면 피해
  FALL_DMG_PER_MS: 10,   // 초과 속도 1m/s 당 피해
};

// 입력 버튼 비트
export const BTN = {
  FWD: 1, BACK: 2, LEFT: 4, RIGHT: 8,
  JUMP: 16, CROUCH: 32, WALK: 64,
  FIRE: 128, ADS: 256, RELOAD: 512, USE: 1024,
};

// 이동 상태 (탄 퍼짐 계산용)
export const MOVE_STATE = { STAND: 0, WALK: 1, RUN: 2, AIR: 3 };
