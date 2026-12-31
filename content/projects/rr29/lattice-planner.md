---
title: "[29th RoboRacer] Lattice Planner: 장애물을 피하는 길 고르기"
date: 2026-09-01 18:00:00 +0900
tags: [lattice-planner, a-star, local-planning, obstacle-avoidance]
url: /posts/rr29-lattice-planner/
cover: /assets/img/posts/rr29-lattice-planner/pl-astar.png
images: [/assets/img/posts/rr29-lattice-planner/pl-astar.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "5. Lattice Planner"
short: Lattice Planner
description: 장애물 회피 경로
weight: 5
---

{{% cells "1fr 1fr 20rem" %}}
**푸는 문제**

Raceline은 트랙이 비어 있을 때의 정답이다. 상자나 다른 차가 있으면 달리는 도중에 비켜 갈 길을 정해야 한다.

**Lattice Planner**

**갈 수 있는 길을 미리 그물처럼 만들어 두고, 달리면서 그중 하나를 고른다.**
||
**Local Planning(지역 계획)**

가까운 앞쪽만 다루기 때문에 이렇게 부른다.

**먼저 읽을 글**

기준이 되는 선을 만드는 방법은 [Raceline]({{< relref "/projects/rr29/raceline" >}}) 글에 있다.
||
{{< vid src="/assets/img/posts/rr29-lattice-planner/avoid-run.mp4" poster="/assets/img/posts/rr29-lattice-planner/avoid-run.jpg" alt="상자 두 개를 피해 지나가는 차" width="340" >}}시험 주행. 상자 두 개 사이로 빠져나간다.{{< /vid >}}
{{% /cells %}}

## 1. 기본 아이디어

```mermaid
flowchart LR
  subgraph PRE[달리기 전]
    A[Raceline] --> B[Node 배치] --> C[Edge 연결]
  end
  subgraph RUN[달리는 동안]
    D[장애물 표시] --> E[막힌 Edge<br/>제외] --> F[A*로<br/>경로 선택]
  end
  C --> E
```

{{% cells %}}
**길은 무한히 많다**

달리면서 모두 따져 볼 수는 없다. 그래서 달리기 전과 달리는 동안의 일로 나눈다.
||
**지하철 노선도와 비슷하다**

노선도를 미리 그려 두고, 당일에는 공사 중인 구간만 지운 뒤 길을 찾는다.
{{% /cells %}}

## 2. 트랙을 따라 휘어진 좌표

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-lattice-planner/pl-sl.png" alt="s와 l 좌표" >}}트랙이 아무리 휘어도 "앞으로"는 s, "옆으로"는 l이다.{{< /fig >}}
||
**Frenet 좌표**

Map의 \(x, y\) 대신 Raceline을 기준으로 본다.

- \(s\): 얼마나 갔는지
- \(l\): 옆으로 얼마나 벗어났는지

장애물 회피가 "\(s\)는 계속 늘리면서 \(l\)을 잠깐 바꾸는 일"로 단순해진다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
**Map 좌표로 돌아가기**

$$
x = x_r(s) - l\sin\theta_r(s),\qquad y = y_r(s) + l\cos\theta_r(s)
$$

Raceline 위의 점에서 왼쪽으로 \(l\)만큼 옮긴다. \(\theta_r\)은 그 지점에서 Raceline이 향하는 방향이다.
||
**급한 코너의 안쪽**

\(l\)이 코너의 반지름보다 커지면 선이 겹쳐 좌표가 꼬인다. 안쪽으로 너무 멀리 Node를 놓을 수 없는 이유다.
{{% /cells %}}

## 3. Lattice Graph

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/rr29-lattice-planner/pl-graph.png" alt="트랙 위의 Lattice Graph" width="640" >}}벽 안에 들어가는 Node는 만들 때 미리 뺀다.{{< /fig >}}
||
**Node**

\(s\)와 \(l\) 방향으로 일정한 간격마다 찍은 점

**Edge**

앞 칸의 Node와 다음 칸의 Node를 잇는 곡선

**차가 따라갈 수 있는 곡선만 담는다**

핸들을 갑자기 꺾을 수 없으므로 Curvature가 매끄럽게 변하는 곡선을 쓴다.
{{% /cells %}}

**Curvature를 거리 \(s\)의 3차식으로 둔다.** 양 끝 Node의 위치, 방향, Curvature가 맞도록 계수를 정한다.

$$
\kappa(s) = a + bs + cs^2 + ds^3
$$

**적분하면 방향이, 다시 적분하면 위치가 나온다.** 위치의 적분은 공식으로 풀리지 않아, 끝점이 맞을 때까지 계수를 조금씩 바꾸며 반복한다. 무겁지만 달리기 전에 한 번만 하면 된다.

$$
\theta(s) = \theta_0 + \int_0^s \kappa(u)\,du,\qquad
x(s) = x_0 + \int_0^s \cos\theta(u)\,du,\qquad
y(s) = y_0 + \int_0^s \sin\theta(u)\,du
$$

## 4. 장애물 표시

{{< fig src="/assets/img/posts/rr29-lattice-planner/pl-inflate.png" alt="장애물을 표시하는 세 단계" >}}경로는 차의 중심이 지나는 선이므로, 차 폭의 절반만큼 떨어져야 차체가 닿지 않는다.{{< /fig >}}

{{% cells %}}
**Map에 없던 점이 장애물이다**

달리는 동안 LiDAR 점을 Map 칸에 찍어 찾는다.
||
**차 폭의 절반만큼 넓힌다**

경로는 차의 중심이 지나는 선이다.
||
**거듭 보인 점만 믿는다**

LiDAR에는 가끔 있지도 않은 점이 찍힌다. 연속해서 보인 점만 확정하고, 확정한 것은 잠깐 안 보여도 바로 지우지 않는다.
{{% /cells %}}

{{% cells %}}
{{< fig src="/assets/img/posts/rr29-lattice-planner/pl-distance.png" alt="Distance Map" width="640" >}}진할수록 장애물에 가깝다. 경로는 빨간 선 안쪽으로 들어갈 수 없다.{{< /fig >}}
||
**Distance Transform(거리 변환)**

모든 칸에 **가장 가까운 장애물까지의 거리**를 미리 계산해 둔다. 어느 지점이든 값 하나만 읽으면 충돌인지 안다.
{{% /cells %}}

```python {filename="collision.py"}
from scipy.ndimage import distance_transform_edt

def build_distance_map(occupied, resolution):
    """occupied: 벽이나 장애물이 있는 칸이 True인 Map."""
    return distance_transform_edt(~occupied) * resolution     # 단위: m

def collides(points, distance_map, half_width, margin):
    """points: Edge가 지나는 칸의 (행, 열) 배열."""
    clearance = distance_map[points[:, 0], points[:, 1]]
    return clearance.min() < half_width + margin
```

## 5. Cost(비용)

충돌하지 않는 길은 여러 개다. 그중 무엇이 좋은지는 **Cost**로 정한다. Edge 하나의 Cost는 다음 항목의 합이다.

| 항목 | 싫어하는 것 | 키우면 |
| --- | --- | --- |
| Raceline 이탈 | 옆으로 벗어난 채 달리기 | 빨리 Raceline으로 돌아옴 |
| Curvature 크기 | 급하게 꺾기 | 완만한 길을 고름 |
| Curvature 변화 | 핸들을 급히 돌리기 | 부드러운 길을 고름 |
| Lane Change | 자꾸 옮겨 다니기 | 고른 길을 유지함 |
| 장애물 근접 | 아슬아슬하게 지나가기 | 더 멀리 돌아감 |

$$
J = \int_{\text{Edge}} \left( w_l\,l^2 + w_\kappa\,\kappa^2 + w_{\kappa'}\,\kappa'^2 \right) ds + w_{\text{lane}}\,\lvert\Delta l\rvert + w_{\text{obs}}\,\phi(d)
$$

{{% cells %}}
**항목들은 서로 당긴다**

Raceline만 크면 장애물 옆을 스치고, 근접만 크면 필요 없이 멀리 돌아간다. 튜닝은 대부분 이 비율을 맞추는 일이다.
||
**제곱을 쓰는 이유**

작은 이탈은 봐주고, 큰 이탈에는 훨씬 큰 벌점을 준다. \(\phi(d)\)는 장애물까지의 거리 \(d\)가 가까울수록 커지는 함수다.
||
**충돌은 Cost로 다루지 않는다**

Edge를 아예 뺀다. 벌점으로 두면 "부딪히는 편이 싸다"는 답이 나올 수 있다.
{{% /cells %}}

## 6. A\* 탐색

{{< fig src="/assets/img/posts/rr29-lattice-planner/pl-astar.png" alt="장애물이 있을 때의 경로 선택" >}}실제 Graph에서 계산한 예시. 장애물이 생기면 충돌하는 Edge가 빠지고, 남은 Edge로 옆을 지나는 길을 고른다.{{< /fig >}}

{{% cells %}}
**푸는 문제**

현재 Node에서 몇 칸 앞까지, Cost의 합이 가장 작은 길 찾기
||
**가망 있는 쪽부터**

$$
f(n) = g(n) + h(n)
$$

\(g\)는 지금까지 쓴 Cost, \(h\)는 남은 Cost의 예상치다. 합이 가장 작은 Node부터 살핀다.
||
**\(h\)의 조건**

실제로 남은 Cost보다 **크지 않으면** 찾은 답이 가장 싼 길이다. \(h=0\)이면 Dijkstra와 같고, 실제 값에 가까울수록 덜 뒤진다.
{{% /cells %}}

{{% cells "2fr 1fr" %}}
```python {filename="lattice_planner.py"}
import heapq, math

def plan(start, goal_step, edges, h, is_blocked):
    # Node: (몇 번째 칸, 좌우 위치)
    # edges[node]: (다음 Node, Cost, 지나는 점들)의 목록
    queue = [(h(start), 0.0, start, [start])]
    best = {start: 0.0}
    while queue:
        _, g, node, path = heapq.heappop(queue)  # f = g + h가 가장 작은 후보
        if node[0] == goal_step:
            return path
        for nxt, cost, points in edges.get(node, []):
            if is_blocked(points):         # 충돌하는 Edge는 없는 셈 친다
                continue
            g_new = g + cost
            if g_new < best.get(nxt, math.inf):  # 더 싼 길일 때만 기록한다
                best[nxt] = g_new
                f = g_new + h(nxt)
                heapq.heappush(queue, (f, g_new, nxt, path + [nxt]))
    return None                            # 모든 길이 막혔다
```
||
**매번 처음부터 다시 한다**

Localization이 갱신될 때마다 새로 탐색한다. 수 m 앞까지만 보므로 부담이 작고, 상황이 바뀌면 바로 반응한다.

**`None`이 나오면**

모든 길이 막힌 것이다. 다음 절에서 다룬다.
{{% /cells %}}

## 7. 길이 없을 때

{{% cells %}}
```mermaid
flowchart TB
  A{끝까지 가는<br/>길이 있나} -->|예| B[그 길을 사용]
  A -->|아니오| C{충분히 먼 곳까지<br/>가는 길이 있나}
  C -->|예| D[갈 수 있는<br/>데까지 사용]
  C -->|아니오| E[Raceline을<br/>기본 경로로 사용]
```
||
**아무 경로도 안 보내면 더 위험하다**

Controller가 예전 경로를 계속 따라간다. 그래서 단계별 대안을 둔다.

**마지막 대안**

Raceline을 그대로 쓰되, 장애물이 가까우면 여유가 있는 쪽으로 조금 밀어 준다.
{{% /cells %}}

## 8. 실제로 Planner 켜기

{{% cells "2fr 3fr" %}}
**1단계. 위치 추정까지 켠다**

Planner는 내 위치와 LiDAR가 있어야 동작한다. 순서는 [Particle Filter]({{< relref "/projects/rr29/particle-filter" >}}) 글과 같다.
||
**2단계. Planner를 켠다**

```bash
ros2 launch lattice_planner lattice.launch.py debug:=true
```

시작하면서 `raceline_rich.csv`, `nodes.csv`, `edges.csv`를 읽는다. 두 줄이 나오고, 경로의 트랙 이름이 지금 트랙과 같아야 한다.

```text
Loaded CSV: .../maps/my_track_auto/raceline_rich.csv  (N=..., Smax=...)
Graph loaded: nodes=... edges=... stations=...
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. RViz에서 눈으로 본다**

`debug:=true`를 주면 Planner가 생각하는 내용이 Topic으로 나온다. RViz의 `Add`에서 추가한다.
||
| Topic | 보이는 것 |
| --- | --- |
| `/lattice/debug/graph` | Node와 Edge |
| `/lattice/debug/obstacles` | 장애물로 판단한 칸 |
| `/global_path` | 고른 경로 |
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 차를 세워 둔 채 상자를 놓는다**

경로가 상자 옆으로 휘고, 치우면 돌아와야 한다. 달리기 전에 이것부터 확인한다.
||
**상자가 없는데 이 줄이 계속 나오면**

```text
A*: Goal blocked! Using partial path to station ...
```

멀쩡한 길을 막혔다고 보는 것이다. `/lattice/debug/obstacles`에서 벽이 옆으로 밀려 있으면 Planner가 아니라 위치가 틀린 것이다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```cpp {filename="lattice.cpp"}
double J = 0.0;
// 옆으로 벗어난 거리
const double dlat = std::abs(nto.l - track_ref_lat_);
// 길이에 비례해 쌓이는 Cost: 굽은 정도, 굽은 정도의 변화, Raceline에서 벗어남
J += cs.s_len * ( w_len_ + w_k_avg_*k_avg_abs_sq
                + w_k_range_*k_range_sq + w_center_*dlat );
// 옆 칸으로 옮기는 Edge에 붙는 벌점
if (e.kind == GraphEdge::Kind::Lateral) J += w_lanechange_;
// 장애물에 가까울수록 커지는 벌점
J += edgeClearanceCost(e, nfrom);
```
||
**5절의 Cost가 들어 있는 코드**

C++ 함수 하나다. 이름 끝에 `_`가 붙은 것이 설정 파일에서 읽은 Weight다.
{{% /cells %}}

{{% cells "3fr 2fr" %}}
```yaml {filename="rrt_params.yaml"}
w_center: 6.0             # 키우면 Raceline에 붙는다
w_k_avg: 5.0              # 키우면 완만한 길을 고른다
w_lanechange: 3.0         # 키우면 옆으로 덜 옮긴다
w_clear_edge: 7.5         # 키우면 장애물에서 멀리 돌아간다
obstacle_confirm_hits: 2  # 점이 이만큼 거듭 보여야 장애물로 확정
```
||
**설정 파일**

값을 키웠을 때 달라지는 점을 주석에 적었다.
{{% /cells %}}

## 9. 한계와 문제점

{{% cells %}}
**그물에 없는 길은 못 간다**

간격이 넓으면 좁은 틈을 두고도 막혔다고 판단하고, 촘촘하면 계산이 늘어난다.
||
**움직임을 예측하지 않는다**

움직이는 차도 멈춘 물체로 다룬다. 추월은 [동적 장애물 인식과 추월]({{< relref "/lab/dynamic-obstacle-overtake" >}}) 글에서 다룬다.
{{% /cells %}}

{{% cells %}}
**위치가 틀리면 유령 장애물이 생긴다**

Localization이 조금만 어긋나도 원래 있던 벽이 밀려 찍히고, 멀쩡한 길이 막힌다.
||
**마지막 대안은 안전을 보장하지 않는다**

정말 막힌 상황에서 Raceline을 따라가면 장애물 쪽으로 갈 수 있다. 속도를 줄이거나 멈추는 판단이 함께 있어야 한다.
{{% /cells %}}
