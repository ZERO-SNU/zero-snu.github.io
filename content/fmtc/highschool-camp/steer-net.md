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

차로를 지키려면 선을 찾고, 가운데를 계산하고, 핸들을 돌려야 합니다. 그런데 사람은 운전할 때 선의 위치를 숫자로 재지 않습니다. 길이 왼쪽으로 휘는 것을 보면 그냥 왼쪽으로 돌립니다.

본 포스트에서는 **영상을 보고 바로 핸들 방향을 답하는 Neural Network**를 다룹니다. 모델이 낸 답을 부드러운 조향으로 바꾸는 과정이 글의 절반을 차지합니다. 실제로 차를 달리게 하는 데 필요한 일의 절반이 거기에 있기 때문입니다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-hero.png" alt="영상 한 장을 넣으면 조향이 나온다" >}}{{< /fig >}}

## 1. 왜 학습인가

흰 선을 찾아 계산하는 방식은 "흰색"을 사람이 숫자로 정해야 합니다. 조명이 바뀌면 같은 선도 어두워지고, 바닥에는 차선이 아닌 흰 선도 있습니다. 예외가 생길 때마다 규칙이 늘어납니다.

학습 방식은 규칙을 쓰는 대신 **예시를 보여 줍니다**. "이런 화면에서는 왼쪽"이라고 표시한 사진을 많이 모아 두면, 모델이 화면과 답 사이의 관계를 스스로 찾습니다. 여러 밝기의 사진을 함께 보여 주면 밝기가 달라져도 덜 흔들리는 모델을 기대할 수 있습니다.

| | 규칙으로 선 찾기 | 학습으로 조향하기 |
| --- | --- | --- |
| 사람이 만드는 것 | 색, 굵기, 기울기 기준 | 사진과 정답 |
| 조명 변화 | 기준값을 다시 맞춤 | 학습한 범위 안에서 버팀 |
| 틀렸을 때 | 어느 단계인지 볼 수 있음 | 이유를 알기 어려움 |

규칙 방식은 [카메라로 차선 찾기]({{< relref "/fmtc/highschool-camp/lane-detection" >}})에서 설명합니다. S1은 학습 방식으로 운전하면서 규칙 방식의 결과를 보조로 씁니다.

## 2. 조향을 분류 문제로

모델에게 "핸들을 몇 도 돌릴까"를 바로 묻는 대신, **왼쪽, 가운데, 오른쪽 중 무엇인가**를 묻습니다. 숫자를 맞히는 Regression이 아니라 보기 중 하나를 고르는 Classification입니다.

사진마다 정확한 각도를 표시하기는 어렵지만 세 방향 중 하나를 고르기는 쉽습니다. 정답을 만들기 쉬워지는 대신 답은 거칠어집니다. 거친 답을 매끄러운 조향으로 바꾸는 방법은 4절에서 다룹니다.

모델은 **CNN**(Convolutional Neural Network)입니다. 작은 필터를 영상 전체에 미끄러뜨리며 특징을 찾고, 크기를 줄여 가며 점점 넓은 범위의 모양을 봅니다.

```mermaid
flowchart LR
  A[영상<br/>640 x 480] --> B[Convolution<br/>선, 모서리]
  B --> C[Pooling<br/>크기 줄이기]
  C --> D[반복<br/>휘어진 모양]
  D --> E[Dense<br/>종합]
  E --> F[Softmax<br/>확률 3개]
```

마지막 Softmax는 세 점수 \(z_i\)를 합이 1인 확률로 바꿉니다.

$$
P_i = \frac{e^{z_i}}{e^{z_{\text{왼}}} + e^{z_{\text{가}}} + e^{z_{\text{오}}}}
$$

실제 주행 영상을 넣으면 다음과 같은 답이 나옵니다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-scenes.png" alt="세 장면에서 모델이 낸 확률" >}}시험 주행에서 녹화한 영상에 모델을 돌린 결과입니다. 막대는 왼쪽과 오른쪽일 확률입니다.{{< /fig >}}

## 3. 영상을 옮겨 두 번 묻기

모델은 학습할 때 본 것과 비슷한 화면에서만 잘 답합니다. 카메라의 높이나 각도가 학습 때와 다르면 차선이 화면의 다른 자리에 나타나고, 모델은 처음 보는 화면을 받게 됩니다.

다시 학습하지 않고 맞추는 방법이 있습니다. **영상을 옆과 아래로 조금 옮겨**, 차선이 학습 때와 비슷한 자리에 오게 하는 것입니다. 얼마나 옮기면 되는지는 조금씩 옮겨 가며 확률을 보면 알 수 있습니다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-shift.png" alt="영상을 옮긴 거리에 따른 확률 변화" >}}같은 사진을 옆으로 옮기며 모델에 넣은 결과. 파란 점선은 왼쪽을 판단하는 위치, 주황 점선은 오른쪽을 판단하는 위치입니다.{{< /fig >}}

그래프에서 두 가지를 읽을 수 있습니다.

- 분명한 왼쪽 커브 사진인데도 옮기지 않으면(0) 모델은 "가운데"라고 답합니다. 왼쪽으로 100 px 넘게 옮겨야 "왼쪽"이라고 답합니다.
- 오른쪽으로 휘는 사진은 그만큼 옮기면 오히려 "가운데"가 됩니다. 두 방향에 맞는 위치가 서로 다릅니다.

그래서 영상 한 장을 서로 다른 두 위치로 옮겨 두 번 넣고, 왼쪽 확률과 오른쪽 확률을 각각 잘 보이는 쪽에서 읽습니다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-dual.png" alt="왼쪽과 오른쪽을 판단할 때 넣는 영상" >}}옮기고 남은 자리는 가장자리 색으로 채웁니다.{{< /fig >}}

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

가장 큰 확률 하나만 고르면 핸들은 왼쪽 끝, 가운데, 오른쪽 끝의 세 자리만 오갑니다. 확률 자체를 쓰면 중간값이 생깁니다. "왼쪽일 확률 0.6"이면 왼쪽으로 60%만 꺾는 식입니다.

$$
u = g_L\,P_{\text{왼}} - g_R\,P_{\text{오}}
$$

\(g_L\)과 \(g_R\)은 확률이 1일 때의 최대 조향입니다. 차마다 좌우로 꺾이는 정도가 달라 따로 둡니다.

영상 한 장의 답은 자주 흔들립니다. 그래서 두 번 다듬습니다. 먼저 최근 네 장을 **새로운 것일수록 크게** 섞습니다.

$$
\bar u_k = \frac{5u_k + 4u_{k-1} + 2u_{k-2} + u_{k-3}}{12}
$$

다음은 Low-pass Filter입니다. 새 값으로 바로 가지 않고 남은 차이의 일부만 따라갑니다. \(\Delta t\)는 지난 계산부터의 시간, \(\tau\)는 얼마나 천천히 따라갈지 정하는 값입니다.

$$
s_k = s_{k-1} + \left(1 - e^{-\Delta t/\tau}\right)\left(\bar u_k - s_{k-1}\right)
$$

```python {filename="steer_net.py"}
WEIGHTS = np.array([1, 2, 4, 5]) / 12            # 뒤가 가장 새 영상

def raw_steer(history, gain_left, gain_right):
    """history: 최근 네 장의 (왼쪽 확률, 오른쪽 확률)"""
    left, right = WEIGHTS @ np.array(history[-4:])
    return gain_left * left - gain_right * right

def smooth(prev, value, dt, tau):
    return prev + (1 - math.exp(-dt / tau)) * (value - prev)
```

{{< fig src="/assets/img/posts/s1-steer-net/sn-filter.png" alt="다듬기 전과 후의 조향" >}}녹화한 주행에 같은 계산을 다시 돌린 결과. 회색의 짧은 떨림이 줄어들지만 파란 선은 조금 늦게 따라갑니다.{{< /fig >}}

부드러움과 빠른 반응은 서로 바꾸는 관계입니다. \(\tau\)를 키우면 떨림이 줄지만 커브에 늦게 반응합니다. 흔들리면 올리고, 커브를 놓치면 내립니다.

## 5. 차로 가운데로 당기기

모델의 답은 길이 **어느 쪽으로 휘는가**입니다. 차가 차로 안에서 **어디에 있는가**는 답하지 않습니다. 곧은 길에서 오른쪽 선에 바짝 붙어 달려도 모델은 "가운데"라고 말할 수 있습니다.

{{< fig src="/assets/img/posts/s1-steer-net/sn-center.png" alt="모델은 치우침을 모른다" width="620" >}}두 상황 모두 길은 곧습니다. 치우친 정도는 차선을 직접 재야 알 수 있습니다.{{< /fig >}}

그래서 차선을 찾아 계산한 조향 \(u_{\text{lane}}\) 쪽으로 일부만 당깁니다.

$$
u = s + \operatorname{clip}\big(w\,(u_{\text{lane}} - s),\; -u_{\max},\; u_{\max}\big)
$$

\(w\)가 0이면 모델만, 1이면 차선만 믿습니다. 한도 \(u_{\max}\)를 두는 이유는 차선을 잘못 찾았을 때 모델의 판단을 통째로 뒤집지 못하게 하기 위해서입니다.

```python {filename="steer_net.py"}
def center_correction(steer, lane_steer, weight, limit):
    if lane_steer is None:        # 차선을 못 봤으면 모델만 믿는다
        return 0.0
    return float(np.clip(weight * (lane_steer - steer), -limit, limit))
```

횡단보도를 지날 때나 차로를 바꾸는 동안에는 줄무늬와 옆 차로의 선이 섞여 보이므로 이 보정을 끕니다. 잘 모를 때는 보정하지 않는 편이 안전합니다.

## 6. 멈춰야 할 때

모델은 어떤 영상을 넣어도 답을 냅니다. 카메라가 빠져 있어도 마지막 영상으로 계속 조향할 수 있습니다. 그래서 답을 쓰기 전에 입력부터 확인합니다.

```python {filename="steer_net.py"}
if now - last_image_time > 0.3:       # 영상이 끊겼다
    return stop()
if len(history) < 4:                  # 아직 네 장이 모이지 않았다
    return stop()
```

## 7. 한계와 문제점

- **배운 것만 압니다.** 학습 자료에 없던 차로나 장면에서는 엉뚱한 답을 자신 있게 냅니다. 바깥 차로에서만 배운 모델은 안쪽 차로에서 제대로 달리지 못해, 회피 중에는 다른 제어를 씁니다.
- **카메라가 움직이면 옮기는 거리도 다시 맞춰야 합니다.** 영상을 옮기는 것은 임시 보정입니다. 근본적으로는 여러 위치의 카메라로 찍은 사진을 학습에 넣어야 합니다.
- **확률은 각도가 아닙니다.** 확률이 0.6이라는 것은 모델이 그만큼 확신한다는 뜻이지, 커브가 60%만큼 휜다는 뜻이 아닙니다. 조향으로 쓰는 것은 편리한 근사입니다.
- **계산이 늦으면 조향도 늦습니다.** 영상마다 모델을 두 번 돌리므로 계산 시간도 두 배입니다. 다른 프로그램이 CPU를 많이 쓰면 조향 주기까지 느려집니다.
