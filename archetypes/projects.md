---
title: "[프로젝트 이름] 글 제목"
linkTitle: 1. 짧은 이름      # 목차에 보일 이름
short: 짧은 이름
weight: 1                   # 연재에서 몇 번째 글인지
description: 한 줄 설명
date: 2027-01-01            # 올리는 날. 앞날을 적으면 그날까지 안 보인다
authors: [{name: 이름}]     # GitHub도 적으려면 {name: 이름, link: "https://github.com/아이디"}
tags: [lidar]
math: true
---

**이 글에서 다루는 것**

무엇을 알게 되는지 한두 문장으로 적는다.

**먼저 읽을 글**

없으면 이 칸을 지운다. 다른 글은 [LiDAR와 SLAM]({{< relref "/projects/rr29/lidar-slam" >}})처럼 연결한다.

## 1. 왜 필요한가

문장은 짧게, `~이다`, `~한다`로 끝낸다. 중요한 말은 **굵게** 쓴다.

{{< flow "LiDAR | 거리를 잰다" "*판단 | 어디로 갈지" "모터 | 움직인다" >}}핵심 상자는 이름 앞에 *를 붙인다.{{< /flow >}}

## 2. 어떻게 동작하는가

**작은 제목**

작은 제목은 굵은 글씨만 있는 줄로 쓴다.

- 나열할 것은 점으로 쓴다.
- 식은 문장 안에 \( v = s / t \)처럼, 따로 보일 때는 아래처럼 쓴다.

$$ v = \frac{s}{t} $$

**그림**

그림을 `static/assets/img/posts/영문-제목/`에 넣고 아래 줄의 주소를 바꾼다.

{{< fig src="/assets/img/posts/build/fov.png" alt="LiDAR가 보는 범위" width="620" >}}그림이 무엇을 보여 주는지 한 줄로 적는다.{{< /fig >}}

## 3. 직접 해 보기

| 값 | 뜻 | 처음 값 |
|---|---|---|
| `max_speed` | 최고 속도 (m/s) | 1.5 |

```python {filename="drive_node.py"}
speed = min(max_speed, 2.0)
```

## 4. 한계와 문제점

**아직 안 되는 것**

어떤 때 잘 안 되는지 적는다.
