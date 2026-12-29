---
title: "29th RoboRacer Autonomous Racing Competition 참가"
date: 2026-08-27 18:00:00 +0900
description: 2026년 8월 부산, IFAC 2026에서 열린 자율주행 레이싱 대회
tags: [roboracer, f1tenth]
url: /posts/rr29-competition/
cover: /assets/img/posts/rr29-overview/lobby-card.jpg
images: [/assets/img/posts/rr29-overview/lobby-card.jpg]
---

ZERO는 2026년 8월 부산에서 열린 29th RoboRacer Autonomous Racing Competition에 참가했습니다.

{{< vid src="/assets/img/posts/rr29-overview/lobby-run.mp4" poster="/assets/img/posts/rr29-overview/lobby-run.jpg" alt="호텔 로비 트랙을 도는 차" width="340" >}}대회를 앞두고 호텔 로비에 만든 트랙에서 시험 주행하는 모습.{{< /vid >}}

## 어떤 대회인가

RoboRacer(옛 이름 F1TENTH)는 1/10 크기의 자율주행차로 겨루는 국제 대회입니다. 참가팀은 정해진 규격에 맞춰 차를 만들고, 스스로 달리는 소프트웨어를 작성합니다. 차의 성능 차이를 제한해 **알고리즘으로 겨루는 대회**입니다.

- **기간**: 2026년 8월 24일 ~ 27일
- **장소**: 부산 BEXCO 제2전시장
- **함께 열린 행사**: IFAC 2026 (국제자동제어연맹 세계대회)
- **트랙**: 약 8 m x 22 m

## 나흘 동안의 일정

```mermaid
flowchart LR
  A[1일차<br/>검차, Map 만들기] --> B[2일차<br/>예선]
  B --> C[3일차<br/>본선 조별 경기]
  C --> D[4일차<br/>본선 토너먼트]
```

## 예선

혼자 달리며 세 가지 미션을 차례로 통과합니다.

1. **Q1**: 빈 트랙을 부딪히지 않고 세 바퀴
2. **Q2**: 어디에 놓일지 모르는 장애물 두 개를 피해 세 바퀴
3. **Q3**: 빈 트랙에서 가장 빠른 한 바퀴

처음부터 끝까지 사람이 손대지 않은 팀은 **Fully Autonomous**로 인정받아 더 높은 순위를 받습니다. 빠르기보다 스스로 달리는 것을 먼저 봅니다.

## 본선

두 대가 트랙 반대편에서 동시에 출발해, **먼저 열 바퀴를 도는 쪽**이 이깁니다. 트랙에는 장애물 세 개가 놓이고, 앞선 차가 절반을 돌면 치웁니다. 상대차와 장애물을 함께 피하면서 추월까지 해야 합니다.

경기 중에는 모든 계산을 차 안의 컴퓨터가 합니다. 조이스틱을 쓰거나 밖에서 명령을 보낼 수 없습니다.

## 더 보기

- [29th RoboRacer 알고리즘 연재]({{< relref "/projects/rr29" >}}): 이 대회에 쓴 방법
- [동적 장애물 인식과 추월]({{< relref "/lab/dynamic-obstacle-overtake" >}}): 상대차를 알아보고 앞지르기
- [대회 공식 사이트](https://2026ifac-roboracer.com/en/index.html)와 [규정](https://2026ifac-roboracer.com/en/rules.html)
