---
title: "[FMTC S1] 카메라로 차선 찾기"
date: 2026-12-29 09:20:00 +0900
tags: [fmtc-s1, computer-vision, lane-detection, opencv, perspective]
url: /posts/s1-lane-detection/
cover: /assets/img/posts/s1-lane-detection/la-steps.png
images: [/assets/img/posts/s1-lane-detection/la-steps.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "3. 차선 찾기"
short: 차선 찾기
description: 픽셀에서 차의 위치까지
weight: 3
---

카메라 영상은 색을 가진 점이 가로 640개, 세로 480개 늘어선 숫자표입니다. 여기에는 "차선"이라는 정보가 없습니다. 어떤 점들이 선인지, 그 선이 몇 m 앞에 있는지는 계산해야 합니다.

본 포스트에서는 **픽셀에서 출발해 차가 차로 안 어디에, 어떤 각도로 있는지** 알아내는 과정을 다룹니다. 이 결과는 [Neural Network 조향]({{< relref "/fmtc/highschool-camp/steer-net" >}})을 차로 가운데로 당기고, [장애물 회피]({{< relref "/fmtc/highschool-camp/obstacle-avoidance" >}})에서 옆 차로로 다 넘어갔는지 확인하는 데 씁니다.

{{< fig src="/assets/img/posts/s1-lane-detection/la-steps.png" alt="차선을 찾는 네 단계" >}}주행 영상에 실제 코드를 적용한 모습. 주황은 점선, 파랑은 실선으로 구분한 결과입니다.{{< /fig >}}

## 1. 흰색을 고르는 방법

보통 영상은 파랑, 초록, 빨강의 양으로 색을 나타냅니다. 이 방식에서는 그늘진 흰 선과 밝은 흰 선의 세 숫자가 모두 다릅니다. 그래서 색을 **H**(색상), **L**(밝기), **S**(색의 진하기)로 바꿔 봅니다. 흰 선은 "밝고 색이 옅은 것"이라는 두 조건으로 표현됩니다. 잔디는 밝아도 색이 진해서 걸러집니다.

밝기 기준을 고정하면 조명이 바뀔 때 무너집니다. 대신 화면마다 바닥의 밝기와 가장 밝은 부분을 재서 그 사이에 기준을 둡니다. 바닥 밝기는 화면의 중앙값 \(L_{50}\)으로, 밝은 부분은 상위 1%의 경계 \(L_{99}\)로 봅니다.

$$
L_{\text{th}} = L_{50} + 0.6\,(L_{99} - L_{50})
$$

바닥과 선이 함께 어두워지면 기준도 같이 내려갑니다.

```python {filename="lane_detect.py"}
hls = cv2.cvtColor(image, cv2.COLOR_BGR2HLS)
L = hls[..., 1]
floor, bright = np.median(L), np.percentile(L, 99)
l_min = max(60, floor + 0.6 * (bright - floor))  # 하한 60
mask = cv2.inRange(hls, (0, int(l_min), 0), (255, 255, 30))

# 가는 선은 지운다. 차선은 굵어서 남는다
kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
```

마지막 줄의 Opening은 흰 부분을 깎았다가 다시 부풀리는 연산입니다. 깎을 때 사라진 가는 선은 부풀려도 돌아오지 않습니다. 주차 칸처럼 가는 선이 이렇게 빠집니다.

## 2. 덩어리에서 선으로

남은 흰 점들을 서로 붙어 있는 덩어리로 묶고, 덩어리마다 선인지 확인합니다. 가늘고 길어야 하고, 식 하나로 매끄럽게 표현되어야 합니다. 흰 차체는 넓게 퍼져 있어 여기서 걸러집니다.

선을 맞출 때는 가로 위치를 세로 위치의 함수로 둡니다. 화면에서 차선은 거의 세로로 서 있기 때문에, 반대로 두면 기울기가 무한대에 가까워집니다.

$$
x = k\,y + b
$$

커브에서는 직선이 맞지 않으므로 충분히 긴 선은 2차식으로 맞춥니다.

## 3. 화면에서 바닥으로

화면의 100 px은 가까운 곳에서는 몇 cm이고 먼 곳에서는 수십 cm입니다. 실제 거리로 판단하려면 화면의 점을 바닥의 점으로 바꿔야 합니다.

필요한 가정은 하나입니다. **차선은 평평한 바닥 위에 있다.** 카메라 높이 \(h\), 아래로 숙인 각도 \(\theta\), 초점거리 \(f\)를 알면 화면의 세로 위치 \(v\)에서 앞쪽 거리 \(d\)가 나옵니다.

$$
d = \frac{h}{\tan\!\left(\theta + \arctan\dfrac{v - c_y}{f}\right)}
$$

\(c_y\)는 화면 가운데의 세로 위치입니다. 화면 아래쪽일수록 카메라가 더 아래를 보는 것이므로 각도가 커지고 거리는 가까워집니다.

{{< fig src="/assets/img/posts/s1-lane-detection/la-bev.png" alt="화면 좌표를 바닥 좌표로 바꾼 모습" >}}왼쪽의 노란 점선은 같은 0.5 m 간격입니다. 화면에서는 멀수록 촘촘해집니다. 거리의 기준은 차 앞의 LiDAR입니다.{{< /fig >}}

위에서 내려다본 좌표에서는 점선 한 토막의 길이가 어디서나 비슷합니다. 그래서 길이만으로 점선과 실선을 나눌 수 있습니다.

```python {filename="lane_ground.py"}
def to_ground(u, v):
    """화면의 점 -> 바닥의 (앞, 오른쪽) 위치, m"""
    ahead = CAM_HEIGHT / np.tan(PITCH + np.arctan((v - CY) / F_PX))
    px_per_m = PX_PER_M_300 * (v - VP_Y) / (300 - VP_Y)  # 소실점에서 0
    return ahead, (u - VP_X) / px_per_m

kind = 'solid' if length > 0.75 else 'dash'
```

## 4. 밀린 것과 돌아간 것 구분하기

평행한 두 차선은 화면에서 한 점으로 모입니다. 이 점을 **Vanishing Point**(소실점)라고 합니다. 소실점은 차가 차로를 얼마나 벗어났는지와 차가 어디를 보는지를 따로 알려 줍니다.

{{< fig src="/assets/img/posts/s1-lane-detection/la-vp.png" alt="옆으로 밀릴 때와 돌아갈 때 화면의 차이" >}}카메라 모형으로 그린 그림. 어두운 부분이 실제 화면이고, 소실점은 화면 위쪽 바깥에 있습니다.{{< /fig >}}

- 차가 **옆으로 밀리면** 선의 아래쪽만 움직이고 소실점은 그대로입니다.
- 차가 **방향을 틀면** 소실점이 옆으로 움직입니다.

두 경우에 필요한 조작이 다르므로 나누어 보는 것이 중요합니다. 기울기 하나만 보면 밀린 것인지 돌아간 것인지 알 수 없습니다.

## 5. 조향 계산

곧은 길에서는 소실점이면 충분하지만, 커브에서는 선이 휘어 소실점이 실제보다 멀리 밀려납니다. 그래서 화면 안의 두 높이에서 차로 가운데를 봅니다. 가까운 점은 **지금의 치우침**, 먼 점은 **앞으로 갈 방향**입니다.

{{< fig src="/assets/img/posts/s1-lane-detection/la-two.png" alt="가까운 점과 먼 점의 오차" width="560" >}}두 높이에서 차로 가운데가 있어야 할 자리와 얼마나 떨어졌는지 봅니다.{{< /fig >}}

$$
\delta = b\,\underbrace{(x_{\text{near}} - x_{\text{near}}^{*})}_{\text{치우침}} + a\,\underbrace{(x_{\text{far}} - x_{\text{far}}^{*})}_{\text{방향}}
$$

먼 점은 앞으로의 변화를 미리 보여 주므로, 흔들림을 줄이는 PD Control의 D와 비슷한 일을 합니다. 앞을 보고 조향한다는 점은 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})와 같습니다.

두 선이 다 보이지 않을 때도 많습니다. 차로의 폭을 알고 있으므로 한쪽 선만 보여도 반 폭만큼 옮겨 가운데를 추정합니다.

```python {filename="lane_detect.py"}
def lane_center(left, right, y, lane_width):
    """left, right: 각 선의 (k, b). 안 보이면 None. lane_width: 그 높이에서의 차로 폭(px)"""
    at = lambda line: line[0] * y + line[1]
    if left and right:
        return (at(left) + at(right)) / 2
    if right:
        return at(right) - lane_width / 2
    if left:
        return at(left) + lane_width / 2
    return None                                  # 둘 다 안 보임

steer = b * (near - NEAR_REF) + a * (far - FAR_REF)   # +는 오른쪽
```

## 6. 엉뚱한 선을 고르지 않기

화면에는 옆 차로의 선, 횡단보도, 장애물 구역의 표시가 함께 보입니다. 매번 처음부터 찾으면 한 장마다 다른 선을 고를 수 있습니다.

차는 순간이동하지 않으므로 선의 위치도 조금씩만 변합니다. 그래서 **직전에 고른 선과 가까운 것**을 고릅니다. 한동안 놓쳤을 때만 넓게 다시 찾습니다. 이런 방식을 Tracking이라고 합니다.

## 7. 한계와 문제점

- **흰색이면 다 후보입니다.** 색과 모양으로 거르지만 정지선이 실선과 붙거나 반사된 빛이 길게 비치면 헷갈립니다. 규칙을 늘릴수록 새로운 예외도 생깁니다.
- **바닥이 평평하다고 가정합니다.** 차가 앞으로 숙거나 바닥이 울면 거리가 틀립니다. 먼 곳일수록 같은 각도 오차가 더 큰 거리 오차가 됩니다.
- **커브에서는 한쪽 선이 자주 사라집니다.** 한 선으로 추정한 가운데는 차로 폭이 일정하다는 가정에 기댑니다.
- **카메라를 옮기면 처음부터 다시 맞춰야 합니다.** 높이, 각도, 기준 위치가 모두 카메라가 고정되어 있다는 전제 위에 있습니다.
