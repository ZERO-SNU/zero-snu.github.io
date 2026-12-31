---
title: "[FMTC S1] Neural Network로 핸들 돌리기"
date: 2026-12-29 09:10:00 +0900
tags: [fmtc-s1, deep-learning, cnn, imitation-learning, control]
url: /posts/s1-steer-net/
cover: /assets/img/posts/s1-steer-net/sn-hero.png
images: [/assets/img/posts/s1-steer-net/sn-hero.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "2. Neural Network 조향"
short: Neural Network 조향
description: 영상에서 조향까지
weight: 2
---

{{% cells "1fr 1fr" %}}
**사람처럼 운전하기**

사람은 선의 위치를 숫자로 재지 않는다. 길이 왼쪽으로 휘는 것을 보면 그냥 왼쪽으로 돌린다.
||
**이 글에서 다루는 것**

**영상을 보고 바로 핸들 방향을 답하는 Neural Network**와, 그 답을 부드러운 조향으로 바꾸는 과정
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-steer-net/sn-hero.png" alt="영상 한 장을 넣으면 조향이 나온다" >}}{{< /fig >}}

## 1. 왜 학습인가

{{% cells %}}
**규칙으로 찾기**

"흰색"을 사람이 숫자로 정한다. 조명이 바뀌면 같은 선도 어두워지고, 차선이 아닌 흰 선도 있다. 예외마다 규칙이 늘어난다.
||
**예시를 보여 주기**

"이런 화면에서는 왼쪽"이라고 표시한 사진을 모아 두면 관계를 스스로 찾는다. 여러 밝기의 사진을 함께 쓰면 밝기 변화에 덜 흔들리는 모델을 기대할 수 있다.
||
**S1은 둘 다 쓴다**

학습 방식으로 운전하고, 규칙 방식의 결과는 보조로 쓴다. 규칙 방식은 [카메라로 차선 찾기]({{< relref "/projects/fmtc-camp/lane-detection" >}})에 있다.
{{% /cells %}}

| | 규칙으로 선 찾기 | 학습으로 조향하기 |
| --- | --- | --- |
| 사람이 만드는 것 | 색, 굵기, 기울기 기준 | 사진과 정답 |
| 조명 변화 | 기준값을 다시 맞춤 | 학습한 범위 안에서 버팀 |
| 틀렸을 때 | 어느 단계인지 볼 수 있음 | 이유를 알기 어려움 |

## 2. 조향을 분류 문제로

{{% cells %}}
**왼쪽, 가운데, 오른쪽 중 하나를 묻는다**

각도를 맞히는 Regression이 아니라 보기 중 하나를 고르는 Classification이다.
||
**정답을 만들기 쉽다**

정확한 각도는 표시하기 어렵지만 세 방향 중 하나는 쉽다. 대신 답은 거칠어진다. 매끄럽게 바꾸는 방법은 4절에 있다.
||
**CNN(Convolutional Neural Network)**

작은 필터를 미끄러뜨리며 특징을 찾고, 크기를 줄여 가며 점점 넓은 범위를 본다. 마지막 확률 셋을 더하면 1이다.
{{% /cells %}}

```mermaid
flowchart LR
  A[영상<br/>640 x 480] --> B[Convolution<br/>선, 모서리]
  B --> C[Pooling<br/>크기 줄이기]
  C --> D[반복<br/>휘어진 모양]
  D --> E[Dense<br/>종합]
  E --> F[Softmax<br/>확률 3개]
```

{{< fig src="/assets/img/posts/s1-steer-net/sn-scenes.png" alt="세 장면에서 모델이 낸 확률" >}}시험 주행에서 녹화한 영상에 모델을 돌린 결과다. 막대는 왼쪽과 오른쪽일 확률이다.{{< /fig >}}

## 3. 영상을 옮겨 두 번 묻기

{{< fig src="/assets/img/posts/s1-steer-net/sn-dual.png" alt="왼쪽과 오른쪽을 판단할 때 넣는 영상" >}}옮기고 남은 자리는 가장자리 색으로 채운다.{{< /fig >}}

{{% cells %}}
**배운 화면과 달라지면 약하다**

카메라의 높이나 각도가 다르면 차선이 화면의 다른 자리에 나타난다.
||
**영상을 옮겨 맞춘다**

다시 학습하지 않고, 차선이 학습 때와 비슷한 자리에 오도록 **옆과 아래로 조금 옮긴다**.
||
**두 번 넣는다**

왼쪽 커브와 오른쪽 커브는 잘 보이는 위치가 다르다. 두 위치로 옮겨 넣고, 각각 잘 보이는 쪽의 확률을 읽는다.
{{% /cells %}}

```python {filename="steer_net.py"}
def shift(image, dx, dy):
    """영상을 오른쪽으로 dx, 아래로 dy px 옮긴다."""
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    h, w = image.shape[:2]
    return cv2.warpAffine(image, M, (w, h), borderMode=cv2.BORDER_REPLICATE)

LEFT, MIDDLE, RIGHT = 0, 1, 2
p_left  = model.predict(shift(image, -120, 50))[LEFT]
p_right = model.predict(shift(image,  -20, 50))[RIGHT]
```

## 4. 확률을 조향으로

{{% cells %}}
**중간값 만들기**

$$
u = g_L\,P_{\text{왼}} - g_R\,P_{\text{오}}
$$

가장 큰 확률만 고르면 핸들은 세 자리만 오간다. 확률을 그대로 쓰면 "왼쪽 0.6"은 왼쪽으로 60%가 된다. \(g_L\)과 \(g_R\)은 최대로 꺾는 정도다.
||
**두 번 다듬기**

1. 최근 네 장의 답을 **새로운 것일수록 크게** 섞는다.
2. Low-pass Filter로 새 값을 조금씩 따라간다.
||
**서로 바꾸는 관계**

많이 다듬으면 떨림이 줄지만 커브에 늦게 반응한다.
{{% /cells %}}

{{% cells %}}
```python {filename="steer_net.py"}
WEIGHTS = np.array([1, 2, 4, 5]) / 12            # 뒤가 가장 새 영상

def raw_steer(history, gain_left, gain_right):
    """history: 최근 네 장의 (왼쪽 확률, 오른쪽 확률)"""
    left, right = WEIGHTS @ np.array(history[-4:])
    return gain_left * left - gain_right * right

def smooth(prev, value, dt, tau):
    return prev + (1 - math.exp(-dt / tau)) * (value - prev)
```
||
{{< fig src="/assets/img/posts/s1-steer-net/sn-filter.png" alt="다듬기 전과 후의 조향" >}}녹화한 주행에 같은 계산을 다시 돌린 결과. 회색의 짧은 떨림이 줄어들지만 파란 선은 조금 늦게 따라간다.{{< /fig >}}
{{% /cells %}}

## 5. 차로 가운데로 당기기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-steer-net/sn-center.png" alt="모델은 치우침을 모른다" width="620" >}}두 상황 모두 길은 곧다. 치우친 정도는 차선을 직접 재야 알 수 있다.{{< /fig >}}
||
**모델은 치우침을 모른다**

길이 **어느 쪽으로 휘는가**만 답한다. 곧은 길에서 오른쪽 선에 붙어 달려도 "가운데"라고 말할 수 있다.

**일부만, 한도 안에서 당긴다**

차선으로 계산한 조향 쪽으로 당긴다. 차선을 잘못 찾아도 모델의 판단을 통째로 뒤집지 못한다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```python {filename="steer_net.py"}
def center_correction(steer, lane_steer, weight, limit):
    if lane_steer is None:        # 차선을 못 봤으면 모델만 믿는다
        return 0.0
    return float(np.clip(weight * (lane_steer - steer), -limit, limit))
```
||
**보정을 끄는 때**

횡단보도를 지날 때와 차로를 바꾸는 동안이다. 줄무늬와 옆 차로의 선이 섞여 보인다. 잘 모를 때는 보정하지 않는 편이 안전하다.
{{% /cells %}}

## 6. 멈춰야 할 때

{{% cells "3fr 2fr" %}}
```python {filename="steer_net.py"}
if now - last_image_time > 0.3:       # 영상이 끊겼다
    return stop()
if len(history) < 4:                  # 아직 네 장이 모이지 않았다
    return stop()
```
||
**입력부터 확인한다**

모델은 어떤 영상을 넣어도 답을 낸다. 카메라가 빠져 있어도 마지막 영상으로 계속 조향할 수 있다.
{{% /cells %}}

## 7. 실제로 모델로 조향하기

{{% cells "2fr 3fr" %}}
**1단계. 카메라와 판단 Node를 켠다**
||
```bash {filename="터미널 1"}
ros2 launch s1_stack s1_stack.launch.py mode:=time_trial
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 모델을 켠다**

- 영상이 들어올 때마다 `/cmd_lane`으로 조향을 내보낸다.
- `--params-file`은 설정값을 파일에서 읽으라는 뜻이다.
- `start_s1.sh`는 이 과정을 한 번에 해 준다.
||
```bash {filename="터미널 2"}
ros2 run steer_net steer_net --ros-args \
    --params-file ~/s1_ws/src/S1/steer_net/config/steer_net.yaml
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 차를 움직이지 않고 답을 본다**

차를 트랙에 놓고 방향만 바꿔 가며 확인한다. 왼쪽 커브 앞에서 첫 번째 값이 커지지 않으면 달리지 않고 영상 위치부터 맞춘다.
||
```bash
ros2 topic echo /steer_net/state
```

**한 줄에 나오는 숫자의 순서**

왼쪽, 가운데, 오른쪽 확률, 모델 조향, 차선 보정, 최종 조향, 계산 시간(ms). 두 위치로 나눠 볼 때 가운데 확률은 0이다.
{{% /cells %}}

**실제 코드** 앞에서 설명한 순서 그대로다.

```python {filename="steer_net.py"}
# 영상을 두 위치로 옮겨 각각 묻는다
left  = self.model.predict(shift_xy(image, d['dual_dx_left'],  d['dual_dy']))[0]
right = self.model.predict(shift_xy(image, d['dual_dx_right'], d['dual_dy']))[2]

# 최근 네 장을 섞어 조향으로 바꾼다
self.dual_history = (self.dual_history + [(left, right)])[-len(DUAL_WEIGHTS):]
stn = dual_stn(self.dual_history, d['dual_gain_left'], d['dual_gain_right'])
```

{{% cells "2fr 3fr" %}}
**4단계. 달리면서 값을 맞춘다**

프로그램을 끄지 않고 바꿀 수 있다. `param set`으로 바꾼 값은 끄면 사라지므로, 맞는 값을 찾으면 설정 파일에 적는다.
||
```bash
ros2 param set /steer_net dual_gain_left 700.0
```

```yaml {filename="steer_net.yaml"}
dual_dy: 50.0            # 영상을 아래로 옮기는 양. 카메라 높이가 바뀌면 다시 맞춘다
dual_dx_left: -120.0     # 왼쪽을 판단할 때 옆으로 옮기는 양
dual_dx_right: -20.0     # 오른쪽을 판단할 때 옆으로 옮기는 양
dual_gain_left: 650.0    # 왼쪽 커브에서 덜 꺾이면 키운다
dual_gain_right: 600.0   # 오른쪽 커브에서 덜 꺾이면 키운다
dual_tau_s: 0.5          # 좌우로 떨리면 키우고, 반응이 늦으면 줄인다
```
{{% /cells %}}

## 8. 한계와 문제점

{{% cells %}}
**배운 것만 안다**

학습 자료에 없던 장면에서는 엉뚱한 답을 자신 있게 낸다. 바깥 차로에서만 배운 모델은 안쪽 차로에서 제대로 달리지 못해, 회피 중에는 다른 제어를 쓴다.
||
**카메라가 움직이면 다시 맞춘다**

영상을 옮기는 것은 임시 보정이다. 근본적으로는 여러 위치의 카메라로 찍은 사진을 학습에 넣어야 한다.
{{% /cells %}}

{{% cells %}}
**확률은 각도가 아니다**

0.6은 그만큼 확신한다는 뜻이지, 커브가 60%만큼 휜다는 뜻이 아니다. 조향으로 쓰는 것은 편리한 근사다.
||
**계산이 늦으면 조향도 늦다**

영상마다 모델을 두 번 돌리므로 계산 시간도 두 배다. 다른 프로그램이 CPU를 많이 쓰면 조향 주기까지 느려진다.
{{% /cells %}}
