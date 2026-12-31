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

{{% cells %}}
**영상에는 차선이 없다**

카메라 영상은 색을 가진 점이 가로 640개, 세로 480개 늘어선 숫자표다. 어떤 점이 선인지는 계산해야 한다.
||
**이 글에서 다루는 것**

**픽셀에서 출발해 차가 차로 안 어디에, 어떤 각도로 있는지** 알아내는 과정
||
**결과를 쓰는 곳**

- [Neural Network 조향]({{< relref "/projects/fmtc-camp/steer-net" >}}): 차로 가운데로 당기기
- [장애물 회피]({{< relref "/projects/fmtc-camp/obstacle-avoidance" >}}): 옆 차로로 다 넘어갔는지 확인
{{% /cells %}}

{{< fig src="/assets/img/posts/s1-lane-detection/la-steps.png" alt="차선을 찾는 네 단계" >}}주행 영상에 실제 코드를 적용한 모습. 주황은 점선, 파랑은 실선으로 구분한 결과다.{{< /fig >}}

## 1. 흰색을 고르는 방법

{{% cells %}}
**색을 바꿔 본다**

파랑, 초록, 빨강으로 보면 그늘진 흰 선과 밝은 흰 선이 전혀 다른 색이 된다. **H**(색상), **L**(밝기), **S**(색의 진하기)로 바꾼다.
||
**밝고 색이 옅은 것**

흰 선의 조건이다. 잔디는 밝아도 색이 진해서 걸러진다.
||
**기준은 화면마다 정한다**

바닥의 밝기와 가장 밝은 부분 사이에 둔다. 화면이 어두워지면 기준도 같이 내려간다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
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
||
**Opening**

흰 부분을 깎았다가 다시 부풀리는 연산이다. 깎을 때 사라진 가는 선은 돌아오지 않는다. 주차 칸처럼 가는 선이 이렇게 빠진다.
{{% /cells %}}

## 2. 덩어리에서 선으로

{{% cells %}}
**묶는다**

남은 흰 점들을 서로 붙어 있는 덩어리로 묶는다.
||
**선인지 확인한다**

가늘고 길어야 하고, 식 하나로 매끄럽게 표현되어야 한다. 흰 차체는 넓게 퍼져 있어 걸러진다.
||
**식으로 맞춘다**

곧은 선은 직선으로, 커브의 긴 선은 곡선으로 맞춘다.
{{% /cells %}}

## 3. 화면에서 바닥으로

{{< fig src="/assets/img/posts/s1-lane-detection/la-bev.png" alt="화면 좌표를 바닥 좌표로 바꾼 모습" >}}왼쪽의 노란 점선은 같은 0.5 m 간격이다. 화면에서는 멀수록 촘촘해진다. 거리의 기준은 차 앞의 LiDAR이다.{{< /fig >}}

{{% cells %}}
**100 px의 뜻이 다르다**

가까운 곳에서는 몇 cm, 먼 곳에서는 수십 cm이다. 실제 거리로 판단하려면 바닥의 점으로 바꿔야 한다.
||
**차선은 평평한 바닥 위에 있다**

필요한 가정은 이것 하나다. 카메라의 높이와 숙인 각도만으로 바닥의 어디인지 계산한다.
||
**점선과 실선을 나눈다**

위에서 내려다보면 점선 한 토막의 길이가 어디서나 비슷하다. 길이만으로 구분한다.
{{% /cells %}}

## 4. 밀린 것과 돌아간 것 구분하기

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-lane-detection/la-vp.png" alt="옆으로 밀릴 때와 돌아갈 때 화면의 차이" >}}카메라 모형으로 그린 그림. 어두운 부분이 실제 화면이고, 소실점은 화면 위쪽 바깥에 있다.{{< /fig >}}
||
**Vanishing Point(소실점)**

평행한 두 차선이 화면에서 모이는 한 점이다.

- **옆으로 밀리면** 선의 아래쪽만 움직이고 소실점은 그대로다.
- **방향을 틀면** 소실점이 옆으로 움직인다.

필요한 조작이 다르다. 기울기 하나만 보면 어느 쪽인지 알 수 없다.
{{% /cells %}}

## 5. 조향 계산

{{% cells %}}
**가까운 곳**

**지금 얼마나 치우쳤는지** 알려 준다.
||
**먼 곳**

**앞으로 어디로 갈지** 알려 준다. 앞을 보고 조향한다는 점은 [Pure Pursuit]({{< relref "/projects/rr29/pure-pursuit" >}})와 같다.
||
**한쪽 선만 보일 때**

차로의 폭을 알고 있으므로 반 폭만큼 옮겨 가운데를 추정한다.
{{% /cells %}}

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

{{% cells %}}
**선이 여러 개 보인다**

옆 차로의 선, 횡단보도, 장애물 구역의 표시가 함께 보인다. 매번 처음부터 찾으면 다른 선을 고를 수 있다.
||
**Tracking**

차는 순간이동하지 않는다. **직전에 고른 선과 가까운 것**을 고르고, 한동안 놓쳤을 때만 넓게 다시 찾는다.
{{% /cells %}}

## 7. 실제로 차선 확인하기

{{% cells "2fr 3fr" %}}
**1단계. 카메라 영상부터 본다**

차선이 보이지 않거나 보닛이 화면을 많이 가리면 각도부터 고친다.
||
```bash
ros2 run rqt_image_view rqt_image_view /cam_lane/image_raw
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 차선 Node를 켠다**

`-r 원래이름:=새이름`은 Topic의 이름을 바꾸는 옵션이다. S1은 모델이 `/cmd_lane`으로 운전하므로, 차선 조향은 `/lane_ref`로 내보내 참고값으로만 쓴다. 바꾸지 않으면 두 Node가 같은 핸들을 두고 다툰다.
||
```bash
ros2 run lane_trace lane_trace --ros-args \
    -r /cmd_lane:=/lane_ref \
    --params-file ~/s1_ws/src/S1/s1_stack/config/front_final.yaml
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 결과를 확인한다**

- 차로 가운데: 조향이 0에 가깝다.
- 왼쪽 선에 붙이면: 오른쪽으로 꺾는 값
- 오른쪽 선에 붙이면: 왼쪽으로 꺾는 값

부호가 반대거나 가운데에서도 값이 크면 기준 위치가 틀린 것이다.
||
```bash
ros2 topic echo /lane_detected     # 차선을 찾았는지
ros2 topic echo /lane_ref          # angular.z가 차선으로 계산한 조향
```
{{% /cells %}}

**2절의 "덩어리에서 선으로"** 실제로는 다음과 같이 처리한다. 마지막 줄은 정해 둔 높이에서의 위치, 기울기, 길이를 저장한다.

```python {filename="lane_trace.py"}
n, lab, st, _ = cv2.connectedComponentsWithStats(mask)   # 붙어 있는 점끼리 번호 매기기
out = []
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < min_area:               # 너무 작은 덩어리는 버린다
        continue
    ys, xs = np.nonzero(lab == i)
    if np.ptp(ys) < 10:                                  # 세로로 너무 짧다
        continue
    k, b = np.polyfit(ys, xs, 1)                         # 직선 맞추기: x = k*y + b
    if abs(k) > 3.0:                                     # 거의 가로로 누운 선이다
        continue
    out += [float(k * y_eval + b), float(k), float(np.ptp(ys) * np.sqrt(1.0 + k * k))]
```

{{% cells "2fr 3fr" %}}
**4단계. 조명에 맞춘다**

선을 놓치거나 바닥을 선으로 보면 밝기 기준을 바꾼다.
||
```yaml {filename="front_final.yaml"}
l_rel_v3: 0.6            # 바닥과 가장 밝은 곳 사이의 기준. 선을 놓치면 낮춘다
s_max: 30                # 색이 이보다 진하면 흰색이 아니다
lane_width_v3: 459.0     # 화면에서 잰 차로의 폭(px)
```
{{% /cells %}}

## 8. 한계와 문제점

{{% cells %}}
**흰색이면 다 후보다**

정지선이 실선과 붙거나 반사된 빛이 길게 비치면 헷갈린다. 규칙을 늘릴수록 새로운 예외도 생긴다.
||
**바닥이 평평하다고 가정한다**

차가 앞으로 숙거나 바닥이 울면 거리가 틀린다. 먼 곳일수록 더 큰 거리 오차가 된다.
{{% /cells %}}

{{% cells %}}
**커브에서는 한쪽 선이 자주 사라진다**

한 선으로 추정한 가운데는 차로 폭이 일정하다는 가정에 기댄다.
||
**카메라를 옮기면 처음부터 다시 맞춘다**

높이, 각도, 기준 위치가 모두 카메라가 고정되어 있다는 전제 위에 있다.
{{% /cells %}}
