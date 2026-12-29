---
title: SNU ZERO 블로그를 시작합니다
date: 2026-11-28 12:00:00 +0900
tags: [f1tenth, roboracer]
url: /posts/welcome/
---

서울대학교 ZERO 동아리의 F1TENTH(RoboRacer) 자율주행 레이싱 작업을 이곳에 정리합니다.

## 주행 스택

```
Sensor(LiDAR, VESC) → Localization(Particle Filter) → Planning(Raceline·회피) → Control(Pure Pursuit) → 모터
```

## 앞으로 올릴 글

- Map에서 Raceline을 자동으로 만드는 파이프라인
- 주행 기록(rosbag)으로 문제 원인을 찾는 진단 도구
- 규칙 기반 Control 위에 얹은 강화학습(속도 residual PPO)
