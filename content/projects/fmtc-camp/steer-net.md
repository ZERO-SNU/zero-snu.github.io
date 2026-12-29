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

차로를 지키려면 선을 찾고, 가운데를 계산하고, 핸들을 돌려야 한다. 그런데 사람은 운전할 때 선의 위치를 숫자로 재지 않는다. 길이 왼쪽으로 휘는 것을 보면 그냥 왼쪽으로 돌린다.

본 포스트에서는 **영상을 보고 바로 핸들 방향을 답하는 Neural Network**를 다룬다. 모델이 낸 답을 부드러운 조향으로 바꾸는 과정도 함께 다룬다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-hero.png" alt="영상 한 장을 넣으면 조향이 나온다" >}}{{< /fig >}}

## 1. 왜 학습인가

흰 선을 찾아 계산하는 방식은 "흰색"을 사람이 숫자로 정해야 한다. 조명이 바뀌면 같은 선도 어두워지고, 바닥에는 차선이 아닌 흰 선도 있다. 예외가 생길 때마다 규칙이 늘어난다.

학습 방식은 규칙을 쓰는 대신 **예시를 보여 준다**. "이런 화면에서는 왼쪽"이라고 표시한 사진을 많이 모아 두면, 모델이 화면과 답 사이의 관계를 스스로 찾는다. 여러 밝기의 사진을 함께 보여 주면 밝기가 달라져도 덜 흔들리는 모델을 기대할 수 있다.

| | 규칙으로 선 찾기 | 학습으로 조향하기 |
| --- | --- | --- |
| 사람이 만드는 것 | 색, 굵기, 기울기 기준 | 사진과 정답 |
| 조명 변화 | 기준값을 다시 맞춤 | 학습한 범위 안에서 버팀 |
| 틀렸을 때 | 어느 단계인지 볼 수 있음 | 이유를 알기 어려움 |

규칙 방식은 [카메라로 차선 찾기]({{< relref "/projects/fmtc-camp/lane-detection" >}})에서 설명한다. S1은 학습 방식으로 운전하면서 규칙 방식의 결과를 보조로 쓴다.

## 2. 조향을 분류 문제로

모델에게 "핸들을 몇 도 돌릴까"를 바로 묻는 대신, **왼쪽, 가운데, 오른쪽 중 무엇인가**를 묻는다. 숫자를 맞히는 Regression이 아니라 보기 중 하나를 고르는 Classification이다.

사진마다 정확한 각도를 표시하기는 어렵지만 세 방향 중 하나를 고르기는 쉽다. 정답을 만들기 쉬워지는 대신 답은 거칠어진다. 거친 답을 매끄러운 조향으로 바꾸는 방법은 4절에서 다룬다.

모델은 **CNN**(Convolutional Neural Network)이다. 작은 필터를 영상 전체에 미끄러뜨리며 특징을 찾고, 크기를 줄여 가며 점점 넓은 범위의 모양을 본다.

```mermaid
flowchart LR
  A[영상<br/>640 x 480] --> B[Convolution<br/>선, 모서리]
  B --> C[Pooling<br/>크기 줄이기]
  C --> D[반복<br/>휘어진 모양]
  D --> E[Dense<br/>종합]
  E --> F[Softmax<br/>확률 3개]
```

마지막에는 왼쪽, 가운데, 오른쪽일 확률이 나온다. 셋을 더하면 1이다.

실제 주행 영상을 넣으면 다음과 같은 답이 나온다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-scenes.png" alt="세 장면에서 모델이 낸 확률" >}}시험 주행에서 녹화한 영상에 모델을 돌린 결과다. 막대는 왼쪽과 오른쪽일 확률이다.{{< /fig >}}

## 3. 영상을 옮겨 두 번 묻기

모델은 학습할 때 본 것과 비슷한 화면에서만 잘 답한다. 카메라의 높이나 각도가 학습 때와 다르면 차선이 화면의 다른 자리에 나타나고, 모델은 처음 보는 화면을 받게 된다.

다시 학습하지 않고 맞추는 방법이 있다. **영상을 옆과 아래로 조금 옮겨**, 차선이 학습 때와 비슷한 자리에 오게 하는 것이다.

왼쪽 커브와 오른쪽 커브는 잘 보이는 위치가 서로 다르다. 그래서 영상 한 장을 두 위치로 옮겨 두 번 넣고, 왼쪽 확률과 오른쪽 확률을 각각 잘 보이는 쪽에서 읽는다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-dual.png" alt="왼쪽과 오른쪽을 판단할 때 넣는 영상" >}}옮기고 남은 자리는 가장자리 색으로 채운다.{{< /fig >}}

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

가장 큰 확률 하나만 고르면 핸들은 왼쪽 끝, 가운데, 오른쪽 끝의 세 자리만 오간다. 확률 자체를 쓰면 중간값이 생긴다. "왼쪽일 확률 0.6"이면 왼쪽으로 60%만 꺾는 식이다.

$$
u = g_L\,P_{\text{왼}} - g_R\,P_{\text{오}}
$$

왼쪽 확률이 크면 왼쪽으로, 오른쪽 확률이 크면 오른쪽으로 꺾인다. \(g_L\)과 \(g_R\)은 최대로 꺾는 정도다.

영상 한 장의 답은 자주 흔들린다. 그래서 두 번 다듬는다. 먼저 최근 네 장의 답을 **새로운 것일수록 크게** 섞는다.

다음은 Low-pass Filter이다. 새 값으로 바로 가지 않고 조금씩 따라간다.

```python {filename="steer_net.py"}
WEIGHTS = np.array([1, 2, 4, 5]) / 12            # 뒤가 가장 새 영상

def raw_steer(history, gain_left, gain_right):
    """history: 최근 네 장의 (왼쪽 확률, 오른쪽 확률)"""
    left, right = WEIGHTS @ np.array(history[-4:])
    return gain_left * left - gain_right * right

def smooth(prev, value, dt, tau):
    return prev + (1 - math.exp(-dt / tau)) * (value - prev)
```

{{< fig src="/assets/img/posts/s1-steer-net/sn-filter.png" alt="다듬기 전과 후의 조향" >}}녹화한 주행에 같은 계산을 다시 돌린 결과. 회색의 짧은 떨림이 줄어들지만 파란 선은 조금 늦게 따라간다.{{< /fig >}}

부드러움과 빠른 반응은 서로 바꾸는 관계다. 많이 다듬으면 떨림이 줄지만 커브에 늦게 반응한다.

## 5. 차로 가운데로 당기기

모델의 답은 길이 **어느 쪽으로 휘는가**이다. 차가 차로 안에서 **어디에 있는가**는 답하지 않는다. 곧은 길에서 오른쪽 선에 바짝 붙어 달려도 모델은 "가운데"라고 말할 수 있다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-center.png" alt="모델은 치우침을 모른다" width="620" >}}두 상황 모두 길은 곧다. 치우친 정도는 차선을 직접 재야 알 수 있다.{{< /fig >}}

그래서 차선을 찾아 계산한 조향 쪽으로 일부만 당긴다. 당기는 양에 한도를 두어, 차선을 잘못 찾았을 때 모델의 판단을 통째로 뒤집지 못하게 한다.

```python {filename="steer_net.py"}
def center_correction(steer, lane_steer, weight, limit):
    if lane_steer is None:        # 차선을 못 봤으면 모델만 믿는다
        return 0.0
    return float(np.clip(weight * (lane_steer - steer), -limit, limit))
```

횡단보도를 지날 때나 차로를 바꾸는 동안에는 줄무늬와 옆 차로의 선이 섞여 보이므로 이 보정을 끈다. 잘 모를 때는 보정하지 않는 편이 안전하다.

## 6. 멈춰야 할 때

모델은 어떤 영상을 넣어도 답을 낸다. 카메라가 빠져 있어도 마지막 영상으로 계속 조향할 수 있다. 그래서 답을 쓰기 전에 입력부터 확인한다.

```python {filename="steer_net.py"}
if now - last_image_time > 0.3:       # 영상이 끊겼다
    return stop()
if len(history) < 4:                  # 아직 네 장이 모이지 않았다
    return stop()
```

## 7. 실제로 모델로 조향하기

**1단계. 카메라와 판단 Node를 켠다.**

```bash {filename="터미널 1"}
ros2 launch s1_stack s1_stack.launch.py mode:=time_trial
```

**2단계. 모델을 켠다.**

```bash {filename="터미널 2"}
ros2 run steer_net steer_net --ros-args \
    --params-file ~/s1_ws/src/S1/steer_net/config/steer_net.yaml
```

영상이 들어올 때마다 모델을 돌려 `/cmd_lane`으로 조향을 내보낸다. `--params-file`은 설정값을 파일에서 읽으라는 뜻이다. `start_s1.sh`는 이 과정을 한 번에 해 준다.

**3단계. 차를 움직이지 않고 모델의 답을 본다.** 차를 트랙에 놓고 방향만 바꿔 가며 확인한다.

```bash
ros2 topic echo /steer_net/state
```

숫자가 한 줄로 나온다. 앞에서부터 왼쪽, 가운데, 오른쪽 확률이고, 이어서 모델 조향, 차선 보정, 최종 조향, 계산 시간(ms)이다. 두 위치로 나눠 볼 때는 가운데 확률을 쓰지 않아 0으로 나온다. 왼쪽 커브 앞에서 첫 번째 값이 커지지 않으면 달리지 않고 영상 위치부터 맞춘다.

실제 코드는 앞에서 설명한 순서 그대로다.

```python {filename="steer_net.py"}
# 영상을 두 위치로 옮겨 각각 묻는다
left  = self.model.predict(shift_xy(image, d['dual_dx_left'],  d['dual_dy']))[0]
right = self.model.predict(shift_xy(image, d['dual_dx_right'], d['dual_dy']))[2]

# 최근 네 장을 섞어 조향으로 바꾼다
self.dual_history = (self.dual_history + [(left, right)])[-len(DUAL_WEIGHTS):]
stn = dual_stn(self.dual_history, d['dual_gain_left'], d['dual_gain_right'])
```

**4단계. 달리면서 값을 맞춘다.** 프로그램을 끄지 않고 바꿀 수 있다.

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

`param set`으로 바꾼 값은 프로그램을 끄면 사라진다. 맞는 값을 찾으면 설정 파일에 적는다.

## 8. 한계와 문제점

- **배운 것만 안다.** 학습 자료에 없던 차로나 장면에서는 엉뚱한 답을 자신 있게 낸다. 바깥 차로에서만 배운 모델은 안쪽 차로에서 제대로 달리지 못해, 회피 중에는 다른 제어를 쓴다.
- **카메라가 움직이면 옮기는 거리도 다시 맞춰야 한다.** 영상을 옮기는 것은 임시 보정이다. 근본적으로는 여러 위치의 카메라로 찍은 사진을 학습에 넣어야 한다.
- **확률은 각도가 아니다.** 확률이 0.6이라는 것은 모델이 그만큼 확신한다는 뜻이지, 커브가 60%만큼 휜다는 뜻이 아니다. 조향으로 쓰는 것은 편리한 근사다.
- **계산이 늦으면 조향도 늦다.** 영상마다 모델을 두 번 돌리므로 계산 시간도 두 배다. 다른 프로그램이 CPU를 많이 쓰면 조향 주기까지 느려진다.
