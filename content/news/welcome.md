---
title: SNU ZERO 블로그를 시작한다
date: 2026-11-28 12:00:00 +0900
description: 자율주행 레이싱 작업 기록
cover: /assets/img/posts/rr29-lattice-planner/pl-graph.png
tags: [f1tenth, roboracer]
url: /posts/welcome/
---

서울대학교 ZERO 동아리의 F1TENTH(RoboRacer) 자율주행 레이싱 작업을 이곳에 정리한다.

## 주행 스택

```mermaid
flowchart LR
  S[Sensor<br/>LiDAR, VESC] --> L[Localization<br/>Particle Filter]
  L --> P[Planning<br/>Raceline, 회피]
  P --> C[Control<br/>Pure Pursuit]
  C --> M[모터]
```

각 단계는 [29th RoboRacer 연재]({{< relref "/projects/rr29" >}})에서 하나씩 설명한다.

## 앞으로 올릴 글

{{% cells %}}
**Raceline 파이프라인**

Map에서 Raceline을 자동으로 만든다.
||
**진단 도구**

주행 기록(rosbag)으로 문제 원인을 찾는다.
||
**강화학습**

규칙 기반 Control 위에 얹은 속도 residual PPO
{{% /cells %}}
