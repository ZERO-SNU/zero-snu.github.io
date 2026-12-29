---
title: "[FMTC S1] 정지선과 신호등, 그리고 판단"
date: 2026-12-29 09:30:00 +0900
tags: [fmtc-s1, yolo, object-detection, state-machine, decision-making]
url: /posts/s1-decision/
cover: /assets/img/posts/s1-decision/sg-rule.png
images: [/assets/img/posts/s1-decision/sg-rule.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "4. 정지선, 신호등, 판단"
short: 정지선, 신호등, 판단
description: 여러 의견 중 하나 고르기
weight: 4
---

빨간불을 보면 멈춘다. 말은 간단하지만 차에게는 질문이 여러 개입니다. 어디에서 멈출까, 언제 다시 출발할까, 피하던 장애물은 어떻게 할까.

본 포스트에서는 **신호등과 정지선을 알아보는 방법**과, 여러 명령 중 **하나를 고르는 판단 Node**를 다룹니다.

{{< fig src="/assets/img/posts/s1-decision/sg-rule.png" alt="횡단보도에서 지켜야 할 일" >}}정지선 앞에 서고, 초록불에 출발합니다.{{< /fig >}}

## 1. 여러 명령 중 하나 고르기

차선, 신호, 장애물을 맡은 프로그램은 저마다 다른 말을 합니다. 그런데 바퀴는 하나입니다. 판단 Node는 교통정리관처럼 **명령 하나만** 골라 바퀴로 보냅니다.

{{< fig src="/assets/img/posts/s1-decision/sg-node.png" alt="여러 명령 중 하나를 고르는 판단 Node" >}}실선은 늘 오는 입력, 점선은 필요할 때만 오는 입력입니다. 주차는 이 글에서 다루지 않습니다.{{< /fig >}}

고르는 방법은 단순합니다. 위에서부터 차례로 확인해 **처음 맞는 줄 하나만** 실행합니다.

| 순서 | 상황 | 차의 동작 |
| --- | --- | --- |
| 1 | 차선 입력이 끊겼다 | 정지 |
| 2 | 정지선 앞이고 초록불이 아니다 | 정지 |
| 3 | 장애물을 피하는 중이다 | 회피 명령 |
| 4 | 그 밖의 경우 | 차선 따라 주행 |

왜 장애물보다 정지선이 먼저일까요. 순서를 바꾸면 빨간불에 서 있다가 횡단보도 너머의 물체를 피하겠다고 출발할 수 있습니다. **틀렸을 때 더 위험한 것**을 위에 둡니다.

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

## 2. 오래된 입력은 버리기

카메라가 멈춰도 마지막으로 받은 명령은 남아 있습니다. 그대로 쓰면 차는 앞을 못 본 채 달립니다. 그래서 명령마다 받은 시각을 적어 두고, 유통기한이 지난 것은 버립니다.

{{< fig src="/assets/img/posts/s1-decision/sg-fresh.png" alt="새 입력과 오래된 입력" width="520" >}}{{< /fig >}}

기한이 너무 짧으면 멀쩡한데도 자꾸 멈추고, 너무 길면 못 본 채 오래 달립니다.

## 3. 신호등 찾기

신호등은 사진으로 학습한 Object Detection 모델 **YOLO**로 찾습니다. YOLO는 영상에서 물체의 종류와 위치를 한 번에 답합니다.

모델은 가끔 틀립니다. 한 장만 믿으면 차가 덜컥거리므로, **최근 다섯 장 중 세 장 이상**에서 보였을 때만 믿습니다.

{{< fig src="/assets/img/posts/s1-decision/sg-vote.png" alt="다섯 장 중 세 장 이상일 때만 인정" >}}원리를 보이려고 만든 예시. 잠깐 놓치거나 한 번 잘못 본 것이 대부분 사라집니다.{{< /fig >}}

## 4. 정지선 찾기

신호등은 멈춰야 하는지를 알려 주지만, **어디에서** 멈출지는 바닥의 정지선이 알려 줍니다. 바닥에는 흰 선이 많아서 세 단계로 골라냅니다.

{{< fig src="/assets/img/posts/s1-decision/sg-stopline.png" alt="정지선을 찾는 단계" >}}주행 영상에 실제 코드를 적용한 모습입니다.{{< /fig >}}

1. **흰색 찾기**: 주변보다 밝은 부분만 남깁니다.
2. **가로선 찾기**: 길게 이어진 가로선을 찾습니다.
3. **줄무늬로 확인**: 선 바로 앞에 횡단보도 줄무늬가 있어야 정지선으로 인정합니다. 출발선 같은 다른 선은 여기서 걸러집니다.

정지선은 가까워질수록 화면 아래로 내려옵니다. 기준 높이에 닿으면 멈춥니다.

{{< fig src="/assets/img/posts/s1-decision/sg-frames.png" alt="정지선에 다가가 멈추는 과정" >}}초록 점은 찾은 정지선, 주황 점선은 멈추는 기준입니다.{{< /fig >}}

## 5. 지금 상황을 기억하기

"빨간불이면 서고, 안 보이면 출발"이라고 만들면 어떻게 될까요. 정지선 앞에 서면 선이 차 앞부분에 가려집니다. 신호등을 잠깐 놓칠 수도 있습니다. 그때마다 차가 출발해 버립니다.

그래서 차는 **지금 어떤 상황인지 기억**합니다. 이런 구조를 State Machine이라고 합니다.

{{< fig src="/assets/img/posts/s1-decision/sg-state.png" alt="wait, at_line, passing" >}}y는 화면에서 정지선의 높이입니다. 클수록 차에 가깝습니다.{{< /fig >}}

- **wait**: 정지선을 찾으며 달립니다.
- **at_line**: 멈춰서 신호를 봅니다. 선이 안 보여도 그대로 서 있습니다.
- **passing**: 횡단보도를 지납니다. 같은 선에 다시 멈추지 않도록 잠시 무시합니다.

{{< vid src="/assets/img/posts/s1-decision/stop-and-go.mp4" alt="정지선에서 멈췄다가 출발하는 과정의 상태 변화" >}}캠프 강의용으로 만든 영상. 신호가 바뀔 때 상태가 어떻게 넘어가는지 보세요.{{< /vid >}}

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

출발 조건은 "빨간불이 아니면"이 아니라 **"초록불이 확실히 보이면"** 입니다. 신호를 놓쳤을 때도 빨간불은 보이지 않기 때문입니다. 모를 때는 멈춰 있는 쪽이 안전합니다.

## 6. 한계와 문제점

- **초록불을 계속 못 보면 출발하지 못합니다.** 안전한 쪽으로 정한 대가입니다. 신호등이 카메라에서 벗어나는 자리에 멈추면 사람이 도와줘야 합니다.
- **통과 시간을 시계로 정합니다.** 정해진 시간 안에 횡단보도를 벗어나지 못하면 같은 정지선에 다시 반응할 수 있습니다. 이동한 거리로 판단하는 편이 낫습니다.
- **우선순위는 상황이 늘수록 복잡해집니다.** 기능이 서너 개일 때는 순서표로 충분하지만, 조건이 겹치기 시작하면 순서만으로 표현하기 어렵습니다.
- **YOLO의 계산이 무겁습니다.** GPU가 없는 노트북에서는 다른 기능이 느려질 수 있어 초당 처리하는 영상 수를 제한합니다.
