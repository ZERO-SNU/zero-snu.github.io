---
title: "[차량 제작] 부품 목록과 조립"
linkTitle: "1. 부품 목록과 조립"
short: 조립
description: 무엇을 사고 어떻게 끼우는가
date: 2026-12-31 19:01:00 +0900
tags: [build, hardware]
url: /posts/build-assembly/
cover: /assets/img/posts/build/car.jpg
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
weight: 1
---

{{% cells %}}
**플랫폼**

Traxxas Ford Fiesta ST Rally VXL. 네 바퀴를 모두 굴리는 1/10 크기의 RC카다.
||
**이 연재에서 만드는 것**

조종기 대신 컴퓨터가 운전하는 차. RC카에서 수신기와 변속기를 빼고 컴퓨터, LiDAR, VESC를 얹는다.
||
**준비 지식**

없어도 된다. 다만 전기를 다루므로 배터리 부분은 꼭 읽는다.
{{% /cells %}}

{{< fig src="/assets/img/posts/build/car.jpg" alt="흰 상자와 안테나를 단 1/10 레이싱카" width="840" >}}ZERO의 1/10 자율주행차. 흰 상자는 대회 규정에 따라 단 감지 상자다.{{< /fig >}}

## 1. 왜 이 차인가

{{% cells %}}
**대회 규격에 맞는다**

RoboRacer 대회 규정은 Traxxas의 1/10 차를 기준으로 만들어졌고, 그 예시 중 하나가 Fiesta ST Rally다. 규격이 달라 떨어질 걱정이 적다.
||
**네 바퀴 굴림**

미끄러운 실내 바닥에서 출발과 제동이 안정적이다.
||
**자료가 많다**

RoboRacer 공식 제작 설명서가 같은 계열의 차를 쓴다. 막혔을 때 찾아볼 곳이 있다.
{{% /cells %}}

## 2. 부품 목록

{{< car3d parts="섀시,모터,조향 서보,배터리,상판,VESC,전원 보드,컴퓨터,라이다,감지 상자" show="" still="/assets/img/posts/build/car-assembly.webp" >}}부품을 누르면 그 부품만 진하게 보인다. 끌어서 돌리고, 막대를 밀면 분해된다.{{< /car3d >}}

| 부품 | 쓰는 제품 | 하는 일 |
|---|---|---|
| 섀시 | Traxxas Ford Fiesta ST Rally VXL | 차체, 바퀴, 서스펜션 |
| 모터 | Velineon 3500 (센서리스 브러시리스) | 바퀴를 굴린다 |
| 모터 제어기 | VESC 6 계열 | 모터와 조향 서보를 움직인다 |
| 컴퓨터 | Jetson Orin NX + Seeed J401 보드 | 모든 계산을 맡는다 |
| LiDAR | Hokuyo UST-10LX | 주위까지의 거리를 잰다 |
| 배터리 | 3S LiPo (11.1 V) | 전기를 준다 |
| 전원 보드 | F1TENTH Powerboard 계열 | 배터리 전기를 나눠 준다 |
| 상판 | F1TENTH Platform Deck 도면 | 컴퓨터와 센서를 얹는 판 |
| 감지 상자 | 직접 제작 | 상대 차의 LiDAR에 잘 보이게 한다 |

{{% cells %}}
**차에 이미 들어 있는 것**

VXL 모델에는 Velineon 3500 모터가 달려 나온다. 모터를 따로 사지 않아도 된다.
||
**감지 상자 규격**

2026년 대회 기준으로 지면에서 10~30 cm 높이에, 네 면이 각각 12 x 12 cm 이상이어야 한다. 규정은 해마다 바뀌므로 다시 확인한다.
{{% /cells %}}

**꼭 재 둘 치수**

{{< fig src="/assets/img/posts/build/size.webp" alt="차를 옆에서 본 그림. 뒷바퀴 축에서 LiDAR 가운데까지 264 mm, 앞뒤 바퀴 축 사이 324 mm, 전체 길이 535 mm, 바닥에서 LiDAR 빛까지 약 160 mm" width="1000" >}}1/10 차를 옆에서 본 치수다.{{< /fig >}}

| 치수 | 값 | 쓰는 곳 |
|---|---|---|
| 뒷바퀴 축에서 LiDAR 가운데까지 | **264 mm** | LiDAR가 본 것을 지도에 맞출 때 |
| 앞뒤 바퀴 축 사이 | **324 mm** | 코너를 도는 각도를 계산할 때 |
| 차 길이와 폭 | **535 x 281 mm** | 벽과 장애물에 닿는지 볼 때 |
| 바닥에서 LiDAR 빛까지 | 약 160 mm | 어느 높이의 물체가 보이는지 알 때 |

- 길이와 폭은 [제조사 제원](https://traxxas.com/ford-fiesta-st-rally-vxl-74276-4)이다. 범퍼나 바퀴를 바꾸면 다시 잰다.
- LiDAR 위치는 우리 차에서 잰 값이다. 상판이 다르면 값도 다르다.
- 바닥에서 잰 높이는 사진으로 계산한 값이다. 바퀴의 스프링이 눌리면 조금 낮아진다.

## 3. 무엇이 무엇에 연결되는가

{{< fig src="/assets/img/posts/build/wiring.png" alt="배터리, 전원 보드, Jetson, LiDAR, VESC, 모터, 서보의 연결" width="1200" >}}주황은 전기, 남색은 신호가 가는 길이다.{{< /fig >}}

{{% cells %}}
**명령이 가는 길**

Jetson이 USB로 VESC에 속도와 조향을 보낸다. VESC가 모터와 서보를 움직인다.
||
**측정이 오는 길**

LiDAR는 랜선으로 거리를, VESC는 USB로 바퀴 회전수를 Jetson에 보낸다.
{{% /cells %}}

## 4. 배터리 안전

{{% cells %}}
**충전**

충전기를 LiPo, BALANCE, **3S**, 3.0 A로 맞춘다. 화면에 3S가 뜨는지 확인하고 시작한다. 자리를 비우지 않는다.
||
**연결**

빨강은 빨강, 검정은 검정. 거꾸로 꽂으면 VESC와 컴퓨터가 함께 망가진다.
||
**바로 빼야 할 때**

부풀거나, 탄 냄새가 나거나, 딱딱 소리가 날 때. 쓰지 않을 때도 차에서 빼 둔다.
{{% /cells %}}

## 5. 실제로 조립하기

{{% cells "2fr 5fr" %}}
**1단계. RC카를 비운다**

{{< fig src="/assets/img/posts/build/car-step1.webp" alt="1단계를 마친 모습" width="420" >}}1단계를 마친 모습{{< /fig >}}
||
- 차체 덮개를 벗긴다.
- 변속기(ESC)와 수신기 상자를 뺀다.
- **모터와 조향 서보는 남긴다.**
- 양옆 가드와 배터리 고정대를 뺀다. 나사는 다시 쓰므로 모아 둔다.
{{% /cells %}}

{{% cells "2fr 5fr" %}}
**2단계. 기둥을 세운다**
||
- 섀시 아래에서 M3 나사로 45 mm 스탠드오프 3개를 고정한다.
- 모터 쪽에 2개, 배터리 쪽에 1개. 배터리를 넣고 빼기 쉽다.
- 주행 중 진동에 풀리지 않도록 나사 고정제를 바른다.
{{% /cells %}}

{{% cells "2fr 5fr" %}}
**3단계. 상판에 부품을 얹는다**

{{< fig src="/assets/img/posts/build/car-step3.webp" alt="상판에 올라가는 부품" width="420" >}}상판에 올라가는 부품{{< /fig >}}
||
- 뒤쪽부터 VESC, 컴퓨터, LiDAR 순서다.
- LiDAR는 맨 앞에 달고 **수평을 맞춘다.** 위를 보면 가까운 낮은 물체를 놓친다.
- 와이파이 안테나 선은 컴퓨터를 고정하기 전에 먼저 꽂는다.
{{% /cells %}}

{{% cells "2fr 5fr" %}}
**4단계. 상판을 섀시에 올린다**

{{< fig src="/assets/img/posts/build/car-step4.webp" alt="상판과 그 아래를 지나는 구동축" width="420" >}}상판과 그 아래를 지나는 구동축{{< /fig >}}
||
- 조향 서보 선을 상판 구멍으로 빼낸 뒤 나사로 고정한다.
- 가운데를 지나는 구동축은 달릴 때 돈다. **전선이 닿지 않게** 케이블타이로 묶는다.
{{% /cells %}}

{{% cells "2fr 5fr" %}}
**5단계. 선을 연결한다**

{{< fig src="/assets/img/posts/build/car-step5.webp" alt="연결하는 전선" width="420" >}}연결하는 전선{{< /fig >}}
||
- 모터 선 3가닥을 VESC에 꽂는다. 거꾸로 돌면 **두 가닥만 서로 바꾸면** 된다.
- 조향 서보 선을 VESC의 서보 단자(PPM)에 꽂는다.
- LiDAR 랜선, VESC USB를 컴퓨터에 꽂는다.
- 배터리는 모든 선을 확인한 뒤 마지막에 연결한다.
{{% /cells %}}

나사 위치와 사진은 [RoboRacer 공식 제작 설명서](https://f1tenth.readthedocs.io/en/main/getting_started/build_car/index.html)에 있다. 설명서는 Slash 섀시와 예전 컴퓨터를 기준으로 하므로, 구멍 위치는 실물에 대어 보고 맞춘다.

## 6. 한계와 문제점

{{% cells %}}
**낮은 속도에서 드르륵거린다**

센서가 없는 모터는 천천히 돌 때 자기 위치를 잘 모른다. 속도를 조금 올리면 사라진다.
||
**무게중심이 높아진다**

상판에 부품을 얹으므로 코너에서 더 기운다. 무거운 배터리는 바닥에 둔다.
||
**같은 부품이어도 차마다 다르다**

핸들 가운데와 속도의 비율이 조금씩 다르다. [첫 주행]({{< relref "/build/car10/first-drive" >}}) 글에서 차마다 따로 잰다.
{{% /cells %}}
