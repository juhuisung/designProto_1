---
name: scroll-mechanism-scene
description: 이미지·로고·스케치를 스크롤하면 분리→결합→작동하는 Three.js 기구 애니메이션(검은 배경, 웹사이트 삽입용)으로 만들 때 사용.
---

# 스크롤 기구 애니메이션

입력 이미지(기구 스케치, 로고 SVG, 렌더 이미지)를 웹사이트 랜딩에 넣을 스크롤 연동 3D 애니메이션으로 만든다. 결과물은 텍스트 없는 삽입용 코드 블록과 미리보기 페이지 두 가지.

## 1. 구조 읽기 (코드 전에)

- 이미지에서 부품 목록, 구동 관계(무엇이 무엇을 움직이나), 대칭·반복 구조를 정리한다.
- AI 생성 이미지는 메커니즘이 성립하지 않는 경우가 많다. 맞물릴 곳이 없는 기어, 떠 있는 허브 같은 부분은 작동하도록 보완하고, 보완한 내용은 사용자에게 알린다.
- 로고 SVG를 받으면 path의 서브패스를 직접 파싱(M/C/L/Z)해서 정확한 형상을 쓴다. 움직이는 부품은 로고 위에 겹쳐 확인한 파라메트릭 형상(타원 등)으로 만들고, 마지막 장면에서 원본 형상으로 크로스페이드한다.
- 단위는 이미지 비례 기준 추정값으로 두고, 추정한 치수는 사용자에게 알린다.

## 2. 장면 구성

- Three.js r150 UMD: `https://cdn.jsdelivr.net/npm/three@0.150.1/build/three.min.js` (MeshPhysicalMaterial transmission·ior·thickness 지원).
- 형상 도구: ExtrudeGeometry(판재·기어·랙·링크, 베벨로 하이라이트), LatheGeometry(회전체 셸, phiStart/phiLength로 창 내기), 직접 만든 가변 반경 튜브(CatmullRom + Frenet 프레임, 근육형·힘줄형 반경 함수), TubeGeometry 나선(리드스크류 나사산).
- 기구 요소 예: 랙앤피니언(피니언 위아래 랙 반대 이동), 크랭크-로커, 평행 4절 링크, 2절 링크 IK(원 교차로 엘보 계산), 리드스크류+너트, 텔레스코픽 피스톤, 진자(핀 피벗, 결합에 따라 감쇠), 짐벌 회전.
- 기어 위상은 맞물림 지점에서 톱니/홈이 맞도록 오프셋을 계산한다.

## 3. 스크롤 타임라인

- 섹션 높이 520vh, 안쪽 stage는 `position:sticky; height:100svh`.
- 진행도 p(0~1)를 smoothstep 구간 함수 `seg(p,a,b)`로 나눈다. 기본: 분리 0~0.1 → 결합 0.1~0.56(부품별로 시차) → 조립/고정 → 작동 0.6~1. 스크롤을 올리면 그대로 역재생.
- 부드러움: `cur += (target-cur)*min(1,dt*7)`. 분리 상태의 대기 모션(흔들림)은 time 기반 sin, 결합할수록 0으로 감쇠.
- 마우스 세로 드래그 = window.scrollBy, 마우스 위치로 카메라 패럴랙스 소량.
- 카메라: 키프레임 [p, 방위각, 고도각] (기본 좌상단 → 정면). 거리는 매 프레임 자동 맞춤: `R`(분리·확장 상태 포함 물체 반경)을 가로·세로 중 좁은 시야각에 맞춰 `dist = R/sin(halfFov)*1.03`. 고정 거리를 쓰면 화면 비율에 따라 잘린다.
- IntersectionObserver로 화면 밖에서는 렌더를 멈춘다. prefers-reduced-motion이면 대기 모션 끔.

## 4. 재질 프리셋 (배경은 순수 #000)

- 환경맵: 검은 씬에 소프트박스 평면(MeshBasic, color.multiplyScalar로 1 초과 밝기) + 정면 그라데이션 평면 → PMREMGenerator.fromScene. RoomEnvironment는 검은 배경에서 플라스틱처럼 하얗게 떠서 쓰지 않는다.
- 브러시드 금속: metalness 1, 캔버스로 만든 줄무늬 roughnessMap. 튜브는 길이 방향, 회전체는 둘레 방향 UV.
- 블랙 유광: MeshPhysicalMaterial color 0x060607, roughness 0.18, clearcoat 1.
- 역광: 소프트박스를 물체 뒤(−z)로, 강한 후면 방향광 + 좌우 림, 정면 조명 약하게.
- 투명 아크릴(판재): transmission 1, ior 1.49, thickness, 옅은 attenuationColor + Extrude 그룹별 재질 배열로 옆면에 emissive → 엣지 발광.
- 투명 아크릴(곡면·겹침 많은 형상): color 0, AdditiveBlending, depthWrite false + onBeforeCompile로 프레넬 림 emissive(`pow(1-|N·V|, 3.2)`). 겹치는 가닥이 많으면 림 세기·envMapIntensity를 낮추고 FrontSide로 하얗게 뭉치는 것을 막는다.

## 5. 확인

- 로컬에 `npm i three@0.150.1 playwright`, CDN 주소를 로컬 경로로 바꾼 테스트 HTML(위아래 더미 콘텐츠 포함)을 만든다.
- Playwright chromium으로 여러 진행도에서 스크린샷을 찍어 직접 열어본다. 콘솔 에러도 수집.
- 확인 항목: 구도(잘림), 부품 겹침·관통, 기어 맞물림, 재질이 검은 배경에서 읽히는지, 최종 장면이 원본과 같은지.
- 확인하지 못한 변경은 사용자에게 그렇다고 말한다.

## 6. 납품

- 삽입용 파일: `<style>` + `<section id="접두사-scrolly">` + `<script>` 2개. 클래스·ID에 고유 접두사를 붙여 사이트와 충돌을 막는다. 텍스트·웹폰트 없음.
- 미리보기: 같은 코드를 `<!DOCTYPE html>` 문서로 감싼 `preview.html`.
- 사용자에게: 붙여넣는 위치, 섹션 높이 조절(`520vh`), 조절할 숫자(카메라 키프레임, 재질 값) 위치를 알려준다.

## 문체

- 사용자에게는 간결한 반말체 한국어로, 바꾼 것과 확인한 것을 구분해 알린다.
