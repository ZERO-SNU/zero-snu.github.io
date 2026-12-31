---
title: "[FMTC S1] 자율주행차를 내 차에 맞추기"
date: 2026-12-29 10:00:00 +0900
tags: [fmtc, education, tuning, calibration, autonomous-driving]
url: /posts/s1-tuning/
cover: /assets/img/posts/s1-tuning/cp-align.png
images: [/assets/img/posts/s1-tuning/cp-align.png]
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "7. 튜닝"
short: 튜닝
description: 카메라, 센서, 조향 세기 맞추기
weight: 7
---

{{% cells %}}
**FMTC 특성화고 자율주행 동계캠프**

S1을 직접 달리게 해 보는 과정이다. 조마다 차가 한 대씩 있고, 같은 코드를 자기 차에 맞춘다.
||
**이 글에서 다루는 것**

**판단 코드를 읽는 방법**과 **차를 튜닝하는 순서**
||
**다른 로봇에도**

S1이 아닌 로봇에도 그대로 쓸 수 있는 순서다.
{{% /cells %}}

## 1. 판단을 만드는 세 단계

| 단계 | 배우는 것 | 자세한 설명 |
| --- | --- | --- |
| 1 | 여러 명령 중 하나를 고르는 판단 Node | [정지선, 신호등, 판단]({{< relref "/projects/fmtc-camp/decision" >}}) |
| 2 | 정지선과 신호를 합쳐 멈추고 출발하기 | [정지선, 신호등, 판단]({{< relref "/projects/fmtc-camp/decision" >}}) |
| 3 | 장애물을 감지해 차로 바꾸기 | [장애물 회피]({{< relref "/projects/fmtc-camp/obstacle-avoidance" >}}) |

**하나씩 더한다** 모든 기능을 한꺼번에 켜면 문제가 생겼을 때 원인을 찾을 수 없다. 차로 유지만 되는 차를 먼저 만든다.

## 2. 차마다 값이 다른 이유

```mermaid
flowchart LR
  A[카메라 위치] --> B[조향 센서]
  B --> C[기준값]
  C --> D[짧은 시험 주행]
  D --> E[점수 비교]
  E -->|값 하나만 바꿔 다시| D
  E --> F[저장]
```

{{% cells %}}
**같은 부품으로 만든 차도 다르다**

카메라의 각도, 조향 센서의 값, 모터의 힘이 조금씩 다르다. 코드에 적힌 숫자는 **어떤 한 대에서** 잘 맞던 값이다.
||
**입력에 가까운 것부터 맞춘다**

센서가 틀어진 채로 조향 세기를 맞추면 틀어진 센서에 맞는 값이 나온다. 나중에 센서를 바로잡으면 처음부터 다시 해야 한다.
{{% /cells %}}

## 3. 카메라부터 맞추기

{{< fig src="/assets/img/posts/s1-tuning/cp-align.png" alt="카메라가 맞을 때와 돌아갔을 때" >}}하늘색은 차가 차로 가운데에 있을 때 차선이 보여야 할 자리다. 오른쪽은 카메라가 돌아간 상황을 영상을 옮겨 흉내 낸 것이다.{{< /fig >}}

{{% cells %}}
**조금만 돌아가도 치우친다**

차는 가운데에 있는데 화면 속 차선이 옆으로 옮겨 가, 코드는 치우쳤다고 생각한다.
||
**Template Matching**

차 앞부분의 무늬처럼 항상 같은 자리에 보이는 부분을 찾아, 기준 사진과 위치를 비교한다.
||
**손으로 먼저 바로잡는다**

프로그램으로 화면을 옮겨 맞추면 잘려 나간 부분은 돌아오지 않는다.
{{% /cells %}}

```python {filename="cam_align.py"}
# patch: 기준 사진의 한 조각
score = cv2.matchTemplate(now, patch, cv2.TM_CCOEFF_NORMED)
_, best, _, (x, y) = cv2.minMaxLoc(score)
print(f'{x - x_ref:+d} px, {y - y_ref:+d} px 어긋남')
```

## 4. 조향 센서는 여러 번 재기

{{% cells %}}
**세 번 반복한다**

핸들을 양쪽 끝까지 돌려 [두 값의 가운데]({{< relref "/projects/fmtc-camp/actuation" >}})를 정면으로 정한다. 한 번으로는 그 값이 믿을 만한지 알 수 없다.
||
**비슷하면**

믿을 수 있다.
||
**크게 다르면**

숫자를 고칠 때가 아니라 배선과 나사를 볼 때다.
{{% /cells %}}

## 5. 한 번에 하나만 바꾸기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-tuning/cp-gain.png" alt="조향 세기에 따른 주행" >}}차로 왼쪽에 치우친 채 출발한 차를 시뮬레이션한 결과. 명령이 바퀴에 늦게 닿기 때문에, 세다고 늘 빨리 맞지는 않는다.{{< /fig >}}
||
**조향 세기**

치우침에 얼마나 크게 반응할지 정한다. 약하면 가운데로 늦게 돌아오고, 세면 지나쳐서 흔들린다.

**같은 조건에서 하나만**

세기와 속도를 함께 바꾸면 무엇 덕분인지 알 수 없다. 같은 자리에서 출발해 같은 시간만큼 달린다.

**숫자로 비교한다**

가운데에서 벗어난 거리의 평균, 조향이 흔들린 정도를 매번 계산한다. 가장 나은 값을 그 차의 설정 파일로 저장한다.
{{% /cells %}}

## 6. 안전하게 시험하기

{{% cells %}}
**출발 전**

앞을 비우고, 옆에 사람이 선 뒤에 출발한다.
||
**정지부터**

멈출 수 있는지 확인하기 전에는 달리지 않는다.
||
**처음에는 짧게**

몇 초면 치우치는지, 흔들리는지 충분히 보인다.
{{% /cells %}}

## 7. 실제로 튜닝하는 순서

{{% cells "2fr 3fr" %}}
**1단계. 카메라를 맞춘다**

- 차선 카메라가 켜진 상태에서 실행한다.
- 안내대로 카메라를 조금씩 돌려 초록색 `MATCHED`가 뜨면 나사를 조이고 `q`로 닫는다.
||
```bash
python3 ~/s1_ws/src/S1/scripts/lane_tuning/cam_align.py
```

**처음 쓰는 차라면** 차로 가운데에 놓고 명령 끝에 `--lane`을 붙여 켠다. 화면의 선에 차선을 맞춘 뒤 `s`를 누르면 그 차의 기준으로 저장된다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 조향 센서를 확인한다**

세 번 켜서 매번 `CALIB:DONE`이 나오고 핸들이 같은 자리로 오는지 본다.
||
```bash
grep CALIB ~/s1_logs/launch.log
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 속도를 낮추고 녹화하며 달린다**

녹화가 있어야 나중에 같은 장면을 다시 볼 수 있다.
||
```bash
ros2 param set /serial_sender th_scale 400
ros2 bag record -o run1 /cam_lane/image_raw /cmd_lane /cmd_out /steer_net/state
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 값 하나를 바꾸고 다시 달린다**

지금 값을 먼저 적어 두고, 이름을 바꿔 새로 녹화한다.
||
```bash
ros2 param get /steer_net dual_gain_left           # 지금 값
ros2 param set /steer_net dual_gain_left 700.0     # 하나만 바꾼다
ros2 bag record -o run2 /cam_lane/image_raw /cmd_lane /cmd_out /steer_net/state
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**5단계. 비교하고 저장한다**

- `ros2 bag play run1`로 틀어 비교한다. 차가 켜져 있으면 녹화된 명령이 바퀴로 갈 수 있으므로, 주행 프로그램을 끈 뒤에 튼다.
- 나은 값을 `steer_net.yaml`에 적고 다시 빌드한다. 빌드하지 않으면 예전 값으로 돌아간다.
||
```bash
cd ~/s1_ws && colcon build --packages-select steer_net
```
{{% /cells %}}

**무엇부터 볼지** 증상으로 고른다.

| 증상 | 먼저 볼 것 |
| --- | --- |
| 곧은 길에서 한쪽으로 붙는다 | 카메라 위치, 조향 가운데 |
| 커브에서 바깥으로 나간다 | 그쪽 `dual_gain`을 키우거나 속도를 낮춘다 |
| 좌우로 흔들린다 | `dual_tau_s`를 키우거나 `dual_gain`을 줄인다 |
| 장애물을 늦게 피한다 | `path_far`를 키운다 |

## 8. 한계와 문제점

{{% cells %}}
**그날의 조건에 맞춘 값이다**

배터리가 줄거나 조명이 바뀌면 다시 달라진다.
||
**짧은 직선의 점수가 전부는 아니다**

커브에서도 좋다는 보장이 없어, 마지막에는 전체 트랙을 달려 확인해야 한다.
||
**숫자로 고칠 수 없는 문제가 있다**

헐거운 카메라나 닳은 부품은 먼저 고쳐야 한다.
{{% /cells %}}
