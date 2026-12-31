---
title: "[차량 제작] VESC와 서보 설정"
linkTitle: "2. VESC와 서보 설정"
short: VESC
description: 모터와 핸들
date: 2026-12-31 19:02:00 +0900
tags: [build, hardware]
url: /posts/build-vesc/
cover: /assets/img/posts/build/wiring.png
images: [/assets/img/posts/build/wiring.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
weight: 2
---

{{% cells %}}
**VESC**

모터를 원하는 속도로 돌리는 장치. 조향 서보도 함께 움직인다.
||
**왜 설정이 필요한가**

VESC는 어떤 모터가 달렸는지 모른다. 모터의 저항과 특성을 한 번 재서 알려 줘야 한다.
||
**준비물**

노트북, USB 케이블, 가득 충전한 배터리, 차를 받칠 상자
{{% /cells %}}

**바퀴를 반드시 띄운다.** 설정하는 동안 모터가 갑자기 돈다. 차를 상자 위에 올리고 손으로 잡는다.

{{< car3d parts="VESC,모터,조향 서보" show="VESC,모터,조향 서보,VESC USB,서보 선,모터 선 3가닥" still="/assets/img/posts/build/car-vesc.webp" >}}이 글에서 설정하는 세 부품과 그 사이의 전선. 끌어서 돌려 본다.{{< /car3d >}}

## 1. 속도와 조향이 움직이는 방법

{{% cells %}}
**속도: ERPM**

VESC는 m/s를 모른다. 모터가 1분에 도는 전기적 회전수(ERPM)로 말한다. 속도에 차마다 잰 비율을 곱한다.

$$ \text{ERPM} = k \cdot v $$
||
**조향: 서보 값**

서보는 0에서 1 사이의 숫자를 받는다. 0.5 근처가 가운데다. 각도에 비율을 곱하고 가운데 값을 더한다.

$$ s = g \cdot \delta + s_0 $$
{{% /cells %}}

## 2. 차마다 맞추는 값

공개 코드 [f1tenth_system](https://github.com/f1tenth/f1tenth_system)의 `f1tenth_stack/config/vesc.yaml`에 모여 있다.

| 값 | 뜻 | 처음 값 |
|---|---|---|
| `speed_to_erpm_gain` | 1 m/s에 필요한 ERPM | 4614 |
| `steering_angle_to_servo_offset` | 바퀴가 똑바를 때의 서보 값 | 0.5304 |
| `steering_angle_to_servo_gain` | 1 rad 꺾을 때의 서보 변화 | -1.2135 |
| `wheelbase` | 앞뒤 바퀴 축 사이 [m] | 0.25 |

{{% cells %}}
**처음 값은 출발점일 뿐이다**

공개 코드에 적힌 값이라 내 차와는 다르다. 예를 들어 Fiesta ST Rally의 `wheelbase`는 0.324다.
||
**조향은 차마다 다르다**

서보를 끼운 각도가 조금씩 다르다. 남의 값을 쓰면 직진 명령에도 옆으로 간다. 재는 방법은 [첫 주행]({{< relref "/build/first-drive" >}}) 글에 있다.
{{% /cells %}}

## 3. 실제로 VESC 설정하기

{{% cells "2fr 3fr" %}}
**1단계. VESC Tool로 연결한다**
||
- [VESC 홈페이지](https://vesc-project.com/)에서 VESC Tool을 받는다. 무료 버전이면 된다.
- 배터리를 연결하고, VESC의 USB를 컴퓨터 대신 노트북에 꽂는다.
- 왼쪽 아래 `AutoConnect`를 누른다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 펌웨어를 맞춘다**
||
- `Firmware` 탭에서 최신 기본 펌웨어를 올린다.
- 이미 잘 달리는 차라면 건너뛴다. 올리면 저장된 설정이 지워질 수 있다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 서보 출력을 켠다**
||
- `App Settings > General > Enable Servo Output`을 켠다.
- 오른쪽의 **아래 화살표와 A가 그려진 버튼**을 눌러 저장한다. 누르지 않으면 핸들이 움직이지 않는다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 모터를 재게 한다**
||
- `Motor Settings > FOC` 아래쪽의 측정 버튼을 화살표 순서대로 누른다. 소리가 나고 바퀴가 돈다.
- 값이 초록색이 되면 `Apply`를 누른다.
- **M이 그려진 버튼**으로 저장한다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**5단계. 낮은 속도를 다듬는다**
||
- `Sensorless` 탭의 `Openloop Hysteresis`와 `Openloop Time`을 0.01로 바꾼다.
- 다시 M 버튼으로 저장한다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**6단계. 제동을 확인한다**
||
- `Allow Braking`이 켜져 있어야 한다. 꺼져 있으면 속도를 줄이라고 해도 모터가 제동하지 않는다.
- `Motor Current Max Brake`가 제동의 세기다. 작은 값에서 시작해 조금씩 키운다.
- `Speed PID Kd`가 크면 전류가 앞뒤로 뒤집혀 드르륵거린다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**7단계. 설정을 파일로 남긴다**
||
모터 설정과 앱 설정을 각각 파일로 저장한다. VESC를 바꾸면 이 값은 따라가지 않으므로 다시 넣어야 한다.
{{% /cells %}}

## 4. 서보가 걸리는 곳 찾기

{{% cells %}}
**끝까지 밀면 안 된다**

바퀴는 섀시에 걸려 더 못 꺾이는데 서보가 계속 밀면 뜨거워지고 고장 난다.
||
**바퀴를 띄우고 찾는다**

서보 값을 조금씩 키우다가 바퀴가 더 꺾이지 않는 곳을 적는다. 거기서 **0.01 안쪽**을 한계로 정한다.
||
**설정 파일에 적는다**

`vesc.yaml`의 `servo_min`과 `servo_max`다. 이 밖의 명령은 잘린다.
{{% /cells %}}

## 5. 잘 안 될 때

| 증상 | 먼저 볼 것 |
|---|---|
| 바퀴가 거꾸로 돈다 | 모터 선 3가닥 중 2가닥을 바꾼다 |
| 핸들이 움직이지 않는다 | `Enable Servo Output`과 A 저장 버튼 |
| 줄이라고 해도 계속 간다 | `Allow Braking` |
| 천천히 갈 때 떨린다 | 5단계의 Openloop 값, `Speed PID Kd` |

## 6. 한계와 문제점

{{% cells %}}
**서보는 각도를 알려 주지 않는다**

명령한 만큼 꺾였는지 알 수 없다. 부딪힌 뒤에는 가운데가 틀어졌는지 다시 확인한다.
||
**비율 하나로는 부족하다**

실제 조향각은 서보 값에 정확히 비례하지 않는다. 여러 각도에서 재서 표로 만들면 더 정확하다.
{{% /cells %}}

화면 그림이 있는 설명은 [공식 VESC 설정 문서](https://f1tenth.readthedocs.io/en/main/getting_started/firmware/firmware_vesc.html)에 있다.
