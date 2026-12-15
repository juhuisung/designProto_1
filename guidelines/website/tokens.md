# 디자인 토큰

웹사이트 스타일은 아래 primitive 토큰을 직접 조합하기보다 컴포넌트 의미 토큰을 우선 사용한다. 값 변경은 이 파일과 구현의 CSS 변수 정의를 함께 갱신한다. Hex 색상과 임의 픽셀 값을 컴포넌트에 직접 쓰지 않는다.

## 색상 토큰

팔레트는 현재 사이트의 흰 바탕, 잉크색 타이포그래피, 골드 및 재료 이미지에서 가져온다. 골드는 장식과 넓은 면에 사용하며, 작은 글자의 기본 색으로 사용하지 않는다.

| Primitive | 기본값 | 용도 |
| --- | --- | --- |
| `--color-canvas` | `#ffffff` | 기본 페이지 바탕 |
| `--color-ink` | `#080808` | 제목, 본문, 핵심 아이콘 |
| `--color-ink-soft` | `#252720` | 어두운 이미지 배경, 보조 강조 면 |
| `--color-muted` | `#595959` | 보조 설명, 메타데이터. 흰 바탕에서 본문 대비 4.5:1 이상 |
| `--color-muted-subtle` | `#767676` | 큰 글자 또는 장식적 캡션. 일반 본문 색으로 사용하지 않음 |
| `--color-accent` | `#e9b64d` | 골드 포인트, 장식 도형, 작은 강조 면 |
| `--color-accent-strong` | `#edbd5b` | 넓은 골드 면, 현재 푸터 색 |
| `--color-on-accent` | `#080808` | 골드 면 위 텍스트 |
| `--color-line` | `#d6d4ce` | 필요한 경우에만 쓰는 구분선, 입력 경계 |
| `--color-danger` | `#b42318` | 오류 텍스트 및 오류 상태 |
| `--color-success` | `#276749` | 완료 상태 텍스트 |

기본 텍스트는 `--color-ink`, 밝은 배경 위 일반 본문은 `--color-muted`를 사용한다. `--color-accent`와 `--color-muted-subtle`은 작은 본문 글자에 사용하지 않는다. 골드 배경의 텍스트는 `--color-on-accent`로 설정한다. 배경이나 브랜드 컬러를 바꾸면 WCAG AA 대비를 다시 확인한다.

## 타이포그래피 토큰

현재 스타일의 기본 서체는 Arial 계열 산세리프와 Didot 계열 세리프다. 시스템에 Didot이 없을 때도 레이아웃이 깨지지 않도록 fallback을 지정한다. 서체 파일을 추가한다면 라이선스를 확인하고 웹폰트 로딩을 최적화한다.

| 토큰 | 기본 설정 | 용도 |
| --- | --- | --- |
| `--font-body` | `Arial, Helvetica, sans-serif` | 본문, 내비게이션, 폼 |
| `--font-display` | `Didot, "Bodoni 72", "Times New Roman", serif` | 브랜드명, 에디토리얼 헤드라인 |
| `--type-caption` | `0.75rem` / 1rem | 이미지 설명, 작은 메타 정보 |
| `--type-label` | `0.875rem` / 1.25rem | 폼 라벨, 내비게이션, 보조 제목 |
| `--type-body-sm` | `0.875rem` / 1.375rem | 보조 설명 |
| `--type-body` | `1rem` / 1.5rem | 본문과 폼 입력 |
| `--type-lead` | `1.25rem` / 1.75rem | 인트로, 핵심 설명 |
| `--type-heading-sm` | `1.5rem` / 1.9rem | 소제목 |
| `--type-heading-md` | `2rem` / 2.4rem | 섹션 제목 |
| `--type-display` | `clamp(3rem, 11vw, 8rem)` / 0.95 | 히어로 헤드라인 |

표의 값은 `font-size / line-height`다. 본문은 산세리프를 사용하고, 디스플레이 세리프는 브랜드 표현이나 짧은 제목에 제한한다. 긴 문단, 폼, 작은 UI에 세리프 디스플레이 서체를 사용하지 않는다. 대문자 스타일은 짧은 영문 라벨에만 제한적으로 적용한다.

## 간격 토큰

4px 기반 배수로 구성한다. 여백은 페이지의 호흡과 정보 그룹을 표현하며, 의미 없는 장식 간격을 만들지 않는다.

| 토큰 | 값 |
| --- | --- |
| `--space-1` | `0.25rem` |
| `--space-2` | `0.5rem` |
| `--space-3` | `0.75rem` |
| `--space-4` | `1rem` |
| `--space-6` | `1.5rem` |
| `--space-8` | `2rem` |
| `--space-12` | `3rem` |
| `--space-16` | `4rem` |
| `--space-24` | `6rem` |
| `--space-32` | `8rem` |

기본 적용 예: 입력 라벨과 필드 사이 `--space-2`, 관련 필드 사이 `--space-6`, 콘텐츠 그룹 사이 `--space-12`, 데스크톱 섹션 사이 `--space-24` 이상.

## 반경 및 경계 토큰

LEVIT의 형태 언어는 기하학적이고 정돈되어 있다. 기본 사각 UI는 각진 형태를 유지한다.

| 토큰 | 값 | 사용 |
| --- | --- | --- |
| `--radius-none` | `0` | 버튼, 입력, 카드, 이미지 프레임의 기본값 |
| `--radius-control` | `var(--radius-none)` | 버튼과 폼 컨트롤 |
| `--radius-card` | `var(--radius-none)` | 프로젝트 카드 |
| `--border-width` | `1px` | 입력 상태 또는 정보 구분이 필요한 경계 |
| `--focus-width` | `2px` | 키보드 포커스 표시 |

원형 장식이나 상태 표시는 원형으로 허용한다. 사각 UI에 라운드나 그림자를 임의로 추가하지 않는다. 포커스 표시는 장식용 테두리 규칙의 예외다.

## 반응형 토큰

모바일 우선으로 구성하고, 콘텐츠에 맞춰 단을 전환한다.

| 이름 | 기준 | 용도 |
| --- | --- | --- |
| `--bp-sm` | `40rem` / 640px | 작은 태블릿, 2열 카드 검토 |
| `--bp-md` | `48rem` / 768px | 내비게이션 및 본문 레이아웃 전환 |
| `--bp-lg` | `64rem` / 1024px | 넓은 그리드, 데스크톱 섹션 배치 |
| `--bp-xl` | `80rem` / 1280px | 콘텐츠 최대 폭 |

미디어 쿼리의 breakpoint는 CSS custom property로 사용할 수 없으므로 실제 CSS에서는 동일한 기준값을 미디어 쿼리에 기록한다. 기준값 변경 시 이 표와 모든 쿼리를 함께 변경한다.

## 모션 토큰

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--motion-fast` | `140ms` | 버튼, 링크의 즉각적인 상태 변화 |
| `--motion-standard` | `240ms` | 이미지 및 패널의 일반 전환 |
| `--motion-emphasis` | `420ms` | 히어로의 제한적 진입 연출 |
| `--motion-ease` | `cubic-bezier(0.2, 0, 0, 1)` | 기본 완화 |

레이아웃을 밀어내는 과도한 애니메이션이나 자동 반복 모션은 피한다. 장식적인 스크롤 모션은 입력과 콘텐츠를 방해하지 않게 하고, `prefers-reduced-motion: reduce`에서는 정지 또는 즉시 전환으로 대체한다.

## 컴포넌트 의미 단위 토큰

아래 semantic 토큰은 primitive를 참조한다. 페이지에서 색상이나 치수를 직접 조합하지 말고 해당 컴포넌트 토큰을 사용한다.

| 컴포넌트 토큰 | 기본 연결 |
| --- | --- |
| `--button-primary-bg` | `--color-ink` |
| `--button-primary-fg` | `--color-canvas` |
| `--button-secondary-bg` | `transparent` |
| `--button-secondary-fg` | `--color-ink` |
| `--button-secondary-border` | `--color-ink` |
| `--button-utility-fg` | `--color-ink` |
| `--field-bg` | `--color-canvas` |
| `--field-fg` | `--color-ink` |
| `--field-border` | `--color-muted-subtle` |
| `--field-border-error` | `--color-danger` |
| `--field-placeholder` | `--color-muted` |
| `--card-bg` | `--color-canvas` |
| `--card-fg` | `--color-ink` |
| `--card-meta` | `--color-muted` |
| `--card-accent` | `--color-accent` |
| `--focus-ring` | `--color-ink` |

상태별 의미 토큰과 사이즈는 [컴포넌트 가이드](./components.md)에 정의한다.
