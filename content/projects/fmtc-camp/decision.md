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

{{% cells "1fr 1fr 1fr" %}}
**푸는 문제**

빨간불에 멈추려면 멈출 위치, 다시 출발할 시점, 피하던 장애물의 처리를 모두 정해야 한다.
||
**알아보기**

**신호등과 정지선을 알아보는 방법**
||
**고르기**

여러 명령 중 **하나를 고르는 판단 Node**
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-decision/sg-rule.png" alt="횡단보도에서 지켜야 할 일" >}}정지선 앞에 서고, 초록불에 출발한다.{{< /fig >}}

## 1. 여러 명령 중 하나 고르기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-decision/sg-node.png" alt="여러 명령 중 하나를 고르는 판단 Node" >}}실선은 늘 오는 입력, 점선은 필요할 때만 오는 입력이다. 주차는 이 글에서 다루지 않는다.{{< /fig >}}
||
**명령 하나만 바퀴로 보낸다**

차선, 신호, 장애물을 맡은 프로그램은 저마다 다른 명령을 낸다. 판단 Node는 교통정리관처럼 고른다.

**틀렸을 때 더 위험한 것을 위에 둔다**

정지선은 장애물보다 먼저 확인한다. 순서를 바꾸면 빨간불에 서 있다가 횡단보도 너머의 물체를 피하겠다고 출발할 수 있다.
{{% /cells %}}

**고르는 순서** 위에서부터 확인해 **처음 맞는 줄 하나만** 실행한다.

| 순서 | 상황 | 차의 동작 |
| --- | --- | --- |
| 1 | 차선 입력이 끊겼다 | 정지 |
| 2 | 정지선 앞이고 초록불이 아니다 | 정지 |
| 3 | 장애물을 피하는 중이다 | 회피 명령 |
| 4 | 그 밖의 경우 | 차선 따라 주행 |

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

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-decision/sg-fresh.png" alt="새 입력과 오래된 입력" width="520" >}}{{< /fig >}}
||
**명령에도 유통기한이 있다**

카메라가 멈춰도 마지막 명령은 남아 있다. 그대로 쓰면 앞을 못 본 채 달린다. 받은 시각을 적어 두고 기한이 지난 것은 버린다.

- 너무 짧으면 멀쩡한데도 자꾸 멈춘다.
- 너무 길면 못 본 채 오래 달린다.
{{% /cells %}}

## 3. 신호등 찾기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-decision/sg-vote.png" alt="다섯 장 중 세 장 이상일 때만 인정" >}}원리를 보이려고 만든 예시. 잠깐 놓치거나 한 번 잘못 본 것이 대부분 사라진다.{{< /fig >}}
||
**YOLO**

사진으로 학습한 Object Detection 모델이다. 물체의 종류와 위치를 한 번에 답한다.

**다섯 장 중 세 장**

모델은 가끔 틀린다. 한 장만 믿으면 차가 덜컥거리므로, **최근 다섯 장 중 세 장 이상**에서 보였을 때만 믿는다.
{{% /cells %}}

## 4. 정지선 찾기

신호등은 멈춰야 하는지를, 바닥의 정지선은 **어디에서** 멈출지를 알려 준다.

{{< fig src="/assets/img/posts/s1-decision/sg-stopline.png" alt="정지선을 찾는 단계" >}}주행 영상에 실제 코드를 적용한 모습이다.{{< /fig >}}

{{% cells %}}
**1. 흰색 찾기**

주변보다 밝은 부분만 남긴다.
||
**2. 가로선 찾기**

길게 이어진 가로선을 찾는다.
||
**3. 줄무늬로 확인**

선 바로 앞에 횡단보도 줄무늬가 있어야 인정한다. 출발선 같은 다른 선은 여기서 걸러진다.
{{% /cells %}}

{{% cells "3fr 1fr" %}}
{{< fig src="/assets/img/posts/s1-decision/sg-frames.png" alt="정지선에 다가가 멈추는 과정" >}}초록 점은 찾은 정지선, 주황 점선은 멈추는 기준이다.{{< /fig >}}
||
**기준 높이에 닿으면 멈춘다**

정지선은 가까워질수록 화면 아래로 내려온다.
{{% /cells %}}

## 5. 지금 상황을 기억하기

{{% cells %}}
**"안 보이면 출발"의 문제**

정지선 앞에 서면 선이 차 앞부분에 가려진다. 신호등을 잠깐 놓칠 수도 있다. 그때마다 차가 출발해 버린다.
||
**State Machine**

그래서 차는 **지금 어떤 상황인지 기억**한다. 상태는 세 가지다.
||
**확실할 때만 출발한다**

"빨간불이 아니면"이 아니라 **"초록불이 확실히 보이면"** 이다. 신호를 놓쳤을 때도 빨간불은 보이지 않는다.
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-decision/sg-state.png" alt="wait, at_line, passing" >}}y는 화면에서 정지선의 높이다. 클수록 차에 가깝다.{{< /fig >}}

{{% cells %}}
**wait**

정지선을 찾으며 달린다.
||
**at_line**

멈춰서 신호를 본다. 선이 안 보여도 그대로 서 있다.
||
**passing**

횡단보도를 지난다. 같은 선에 다시 멈추지 않도록 잠시 무시한다.
{{% /cells %}}

{{< vid src="/assets/img/posts/s1-decision/stop-and-go.mp4" alt="정지선에서 멈췄다가 출발하는 과정의 상태 변화" >}}캠프 강의용으로 만든 영상. 신호가 바뀔 때 상태가 넘어가는 과정.{{< /vid >}}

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

## 6. 실제로 신호등에서 멈추기

{{% cells "2fr 3fr" %}}
**1단계. 미션 모드로 켠다**

신호등과 정지선 판단은 `mission`에서만 켜진다. `sign_detect`(신호등), `lane_trace`(정지선), `decision_auto`(판단)가 함께 켜진다.
||
```bash
~/s1_ws/src/S1/scripts/start_s1.sh mission
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 차를 세워 둔 채 인식부터 확인한다**

- 정지선 앞에 차를 놓고 신호등을 바꿔 본다.
- 차를 정지선 쪽으로 밀면 `/stop_line_y`가 커진다. 설정한 `stop_line_y`에 닿는 자리가 멈출 자리다.
- 너무 일찍 멈추면 값을 키우고, 선을 넘으면 줄인다.
||
```bash
ros2 topic echo /light_stop      # 빨간불이나 노란불이면 true
ros2 topic echo /light_green     # 초록불이면 true
ros2 topic echo /stop_line_y     # 화면에서 정지선의 높이. 안 보이면 음수
```

```yaml {filename="front_1019.yaml"}
stop_line_mode: true     # 신호등의 크기가 아니라 정지선 위치로 멈춘다
stop_line_y: 285.0       # 정지선이 이 높이까지 내려오면 멈춘다
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 판단 결과를 본다**

출발시킨 뒤 `/cmd_auto`를 보면 지금 고른 명령이 나온다. 빨간불에서는 `linear.x`가 0이어야 한다.
||
```bash
ros2 topic echo /cmd_auto
```
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="decision_auto.py"}
cw_stop = self.stop_line_mode and self.update_crosswalk(current_time, fresh)

if cw_stop:                                            # 1. 정지선과 신호
    msg.angular.z = self.current_lane_cmd.angular.z    #    핸들은 유지하고
    msg.linear.x = 0.0                                 #    속도만 0으로
elif (current_time - self.last_obs_time) < 0.2:        # 2. 장애물 회피
    msg = self.current_obs_cmd
else:                                                  # 3. 차로 유지
    msg = self.current_lane_cmd

self.pub_auto.publish(msg)
```
||
**1절의 순서표가 코드가 된 모습**

`if`와 `elif`의 순서로 나타난다. 주차와 입력 확인 부분은 뺐다. 속도만 0으로 만들고 핸들은 차로 유지 명령을 그대로 따른다.
{{% /cells %}}

## 7. 한계와 문제점

{{% cells %}}
**초록불을 계속 못 보면 출발하지 못한다**

안전한 쪽으로 정한 대가다. 신호등이 카메라에서 벗어나는 자리에 멈추면 사람이 도와줘야 한다.
||
**통과 시간을 시계로 정한다**

시간 안에 횡단보도를 벗어나지 못하면 같은 정지선에 다시 반응할 수 있다. 이동한 거리로 판단하는 편이 낫다.
{{% /cells %}}

{{% cells %}}
**우선순위는 상황이 늘수록 복잡해진다**

기능이 서너 개일 때는 순서표로 충분하지만, 조건이 겹치면 순서만으로 표현하기 어렵다.
||
**YOLO의 계산이 무겁다**

GPU가 없는 노트북에서는 다른 기능이 느려질 수 있어 초당 처리하는 영상 수를 제한한다.
{{% /cells %}}
