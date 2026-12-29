---
title: "[FMTC S1] 정지선과 신호등, 그리고 판단"
date: 2026-12-29 09:30:00 +0900
tags: [fmtc-s1, yolo, object-detection, state-machine, decision-making]
url: /posts/s1-decision/
cover: /assets/img/posts/s1-decision/sg-frames.png
images: [/assets/img/posts/s1-decision/sg-frames.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "4. 정지선, 신호등, 판단"
short: 정지선, 신호등, 판단
description: 여러 의견 중 하나 고르기
weight: 4
---

빨간불을 보면 멈춘다. 말은 간단하지만 차에게는 질문이 여러 개입니다. 지금 보이는 빨간색이 정말 신호등인가, 어디에서 멈춰야 하는가, 피하던 장애물은 어떻게 하는가, 언제 다시 출발하는가.

본 포스트에서는 **신호등과 정지선을 알아보는 방법**과, 여러 기능이 낸 의견 중 **하나를 고르는 판단 Node**를 다룹니다.

{{< fig src="/assets/img/posts/s1-decision/sg-frames.png" alt="정지선에 다가가 멈추는 과정" >}}정지선으로 다가가는 주행 영상. 초록 점은 검출한 정지선, 주황 점선은 멈추는 기준입니다.{{< /fig >}}

## 1. 신호등 찾기

신호등은 크기와 위치가 계속 달라지고 빨간색 물건은 주변에 많습니다. 색만으로는 어려우므로 사진으로 학습한 Object Detection 모델 **YOLO**를 씁니다. YOLO는 영상 한 장을 한 번에 훑어 물체마다 세 가지를 답합니다.

| 출력 | 뜻 | 쓰는 방법 |
| --- | --- | --- |
| Class | 빨간불, 초록불 같은 종류 | 멈출지 갈지 |
| Bounding Box | 물체를 둘러싼 네모 | 작으면 멀리 있는 것이므로 무시 |
| Confidence | 모델의 확신, 0에서 1 | 기준보다 낮으면 버림 |

모델은 가끔 틀립니다. 한 장에서 놓치기도 하고, 없는 빨간불을 보기도 합니다. 한 장만 믿으면 차가 덜컥거립니다. 그래서 **최근 다섯 장 중 세 장 이상**에서 보였을 때만 믿습니다.

{{< fig src="/assets/img/posts/s1-decision/sg-vote.png" alt="다섯 장 중 세 장 이상일 때만 인정" >}}원리를 보이려고 만든 예시. 위의 빈칸은 놓친 장면, 오른쪽 끝에 홀로 있는 칸은 잘못 본 장면입니다.{{< /fig >}}

짧게 놓친 것과 한 번 잘못 본 것이 대부분 사라집니다. 대신 신호가 바뀐 것을 두세 장 늦게 압니다.

```python {filename="sign_detect.py"}
history = deque(maxlen=5)

def vote(seen):
    """이번 영상에서 빨간불을 봤으면 seen=True"""
    history.append(seen)
    return sum(history) >= 3
```

## 2. 정지선 찾기

신호등은 **멈춰야 하는지**를 알려 주지만 **어디에서** 멈출지는 알려 주지 않습니다. 멈출 자리는 바닥의 정지선입니다.

바닥에는 가로선이 여럿 있어서 가로선만 찾으면 엉뚱한 곳에 섭니다. 정지선이 다른 가로선과 다른 점은 **바로 앞에 횡단보도 줄무늬가 있다**는 것입니다. 두 가지를 함께 확인합니다.

{{< fig src="/assets/img/posts/s1-decision/sg-stopline.png" alt="정지선을 찾는 단계" >}}실제 코드의 처리 단계를 주행 영상에 적용한 모습입니다.{{< /fig >}}

1. **흰 부분만 남깁니다.** 주변보다 밝은 좁은 부분을 뽑는 Top-hat 연산을 씁니다. 그늘과 조명 얼룩은 넓게 퍼져 있어 사라집니다.
2. **긴 가로선을 찾습니다.** Hough Transform은 흰 점들이 가장 많이 놓이는 직선을 찾는 방법입니다.
3. **줄무늬를 셉니다.** 찾은 선의 조금 위를 따라가며 흰 띠가 다섯 개 이상이면 정지선으로 인정합니다.

```python {filename="stop_line.py"}
def count_stripes(mask, y_at, offset):
    """가로선에서 offset px 위를 따라가며 흰 띠의 수를 센다. y_at(x): 선의 세로 위치"""
    xs = np.arange(mask.shape[1])
    ys = np.clip(y_at(xs) - offset, 0, mask.shape[0] - 1).astype(int)
    white = mask[ys, xs] > 0
    return int(np.sum(white[1:] & ~white[:-1]))      # 검정에서 흰색으로 바뀐 횟수
```

정지선이 가까워질수록 화면에서는 아래로 내려옵니다. 거리로 바꾸지 않아도, 화면의 세로 위치가 기준에 닿으면 멈추면 됩니다.

{{< fig src="/assets/img/posts/s1-decision/sg-approach.png" alt="다가갈수록 내려오는 정지선" width="640" >}}같은 주행에서 0.2초마다 검출한 값. 기준을 지난 뒤 값이 일정한 구간은 차가 멈춘 구간입니다.{{< /fig >}}

## 3. 하나만 고르기

차로 유지, 장애물 회피, 신호가 각각 다른 말을 합니다. 섞지 않고 **중요한 순서대로 확인해 처음 걸리는 하나**를 고릅니다.

{{< fig src="/assets/img/posts/s1-decision/sg-priority.png" alt="판단의 우선순위" width="620" >}}{{< /fig >}}

순서를 정하는 기준은 "틀렸을 때 무엇이 더 위험한가"입니다. 정지선이 회피보다 위에 있는 이유도 같습니다. 순서를 바꾸면, 빨간불에 서 있다가 횡단보도 너머의 물체를 피하겠다고 출발할 수 있습니다.

```python {filename="decision.py"}
def decide(now, lane, obstacle, must_stop):
    if now - lane.time > 0.5:            # 차선 명령이 끊겼다
        return STOP
    if must_stop:                        # 정지선이고 초록불이 아니다
        return STOP
    if now - obstacle.time < 0.2:        # 회피 명령이 살아 있다
        return obstacle.command
    return lane.command
```

회피 Node는 피할 때만 명령을 보냅니다. 그래서 "회피 중인가"를 따로 묻지 않고 **최근에 명령이 왔는가**로 판단합니다. 회피 프로그램이 꺼져도 0.2초 뒤면 저절로 차로 유지로 돌아갑니다.

## 4. 기억이 필요한 순간

위의 `must_stop`은 지금 화면만 보고 정할 수 없습니다. 정지선 앞에 서면 선이 차 앞부분에 가려 보이지 않을 수 있습니다. "선이 안 보이면 출발"이라는 규칙이라면 빨간불에 그냥 지나갑니다.

그래서 **지금까지의 상황을 상태로 기억**합니다. 이런 구조를 State Machine이라고 합니다.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> wait
  wait --> at_line: 정지선이 기준에 닿음
  at_line --> passing: 초록불이 0.5초 이어짐
  passing --> wait: 5초 지남
```

- **wait**: 정지선을 찾으며 달립니다.
- **at_line**: 멈춰서 신호를 봅니다. 선이 보이지 않아도 이 상태를 유지합니다.
- **passing**: 횡단보도를 지나는 동안 같은 선에 다시 멈추지 않도록 잠시 무시합니다.

```python {filename="decision.py"}
def step(self, now, line_y, light_ok, green_since):
    """멈춰야 하면 True. green_since: 초록불이 이어지기 시작한 시각, 없으면 None"""
    if self.state == 'wait' and line_y is not None and line_y >= STOP_Y:
        self.state = 'at_line'
    if self.state == 'at_line':
        if not light_ok or green_since is None or now - green_since < 0.5:
            return True                          # 확실한 초록불이 아니면 계속 정지
        self.state, self.t0 = 'passing', now
    if self.state == 'passing' and now - self.t0 > 5.0:
        self.state = 'wait'
    return False
```

출발 조건을 "빨간불이 아니면"이 아니라 **"초록불이 확실히 보이면"** 으로 둔 점이 중요합니다. 신호등을 놓쳤거나 카메라가 끊겨도 빨간불은 보이지 않습니다. 모를 때 멈추는 쪽이 안전합니다.

## 5. 한계와 문제점

- **초록불을 계속 못 보면 출발하지 못합니다.** 안전한 쪽으로 정한 대가입니다. 신호등이 카메라에서 벗어나는 자리에 멈추면 사람이 도와줘야 합니다.
- **통과 시간을 시계로 정합니다.** 5초 안에 횡단보도를 벗어나지 못하면 같은 정지선에 다시 반응할 수 있습니다. 이동한 거리로 판단하는 편이 낫습니다.
- **우선순위는 상황이 늘수록 복잡해집니다.** 기능이 서너 개일 때는 순서표로 충분하지만, 조건이 겹치기 시작하면 순서만으로 표현하기 어렵습니다.
- **YOLO의 계산이 무겁습니다.** GPU가 없는 노트북에서는 다른 기능이 느려질 수 있어 초당 처리하는 영상 수를 제한합니다.
