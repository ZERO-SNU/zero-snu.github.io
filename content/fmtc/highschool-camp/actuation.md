---
title: "[FMTC S1] 명령을 바퀴까지 전달하기"
date: 2026-12-29 09:50:00 +0900
tags: [fmtc-s1, arduino, serial, feedback-control, safety]
url: /posts/s1-actuation/
cover: /assets/img/posts/s1-actuation/ct-hysteresis.png
images: [/assets/img/posts/s1-actuation/ct-hysteresis.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
linkTitle: "6. 명령 전달과 조향 제어"
short: 명령 전달과 조향 제어
description: 안전장치, Serial, 조향 모터
weight: 6
---

판단이 끝나면 숫자 두 개가 남습니다. 속도와 조향입니다. 이 숫자가 실제로 바퀴를 돌리기까지는 몇 단계를 더 거칩니다.

본 포스트에서는 **명령이 노트북에서 Arduino를 거쳐 바퀴로 가는 길**과, 그 길이 끊겼을 때 차를 멈추는 방법을 다룹니다.

```mermaid
flowchart LR
  A[decision_auto] --> M{cmd_mux}
  K[키보드 / 조이스틱] --> M
  M --> S[serial_sender]
  S -->|USB| R[Arduino]
  R --> D[구동 모터]
  R --> T[조향 모터]
```

## 1. 사람과 자동 사이

자율주행 중에도 사람이 언제든 개입할 수 있어야 합니다. `cmd_mux`는 수동, 자동, 정지 가운데 하나만 통과시키는 문입니다. Multiplexer의 줄임말입니다.

안전을 위한 규칙은 세 가지입니다.

- **정지 상태로 시작합니다.** 켜자마자 달리는 일이 없습니다.
- **모드를 바꾸면 0.2초 동안 먼저 멈춥니다.** 앞 모드의 마지막 명령이 남아 튀어 나가는 것을 막습니다.
- **명령이 끊기면 멈춥니다.** 마지막 명령을 계속 쓰지 않습니다.

```python {filename="cmd_mux.py"}
def select(self, now):
    if self.mode == 'STOP' or now - self.changed < 0.2:
        return ZERO
    source, timeout = {'AUTO': (self.auto, 0.3), 'MANUAL': (self.manual, 0.5)}[self.mode]
    if source.time is None or now - source.time > timeout:
        return ZERO                          # 오래된 명령은 쓰지 않는다
    return source.command
```

## 2. 어디가 끊겨도 멈추기

프로그램이 죽거나 선이 빠지면 "멈춰"라는 명령도 보낼 수 없습니다. 그래서 받는 쪽이 **한동안 소식이 없으면 스스로 멈추도록** 만듭니다. 이런 장치를 Watchdog이라고 합니다.

한 곳에만 두면 그 아래가 끊겼을 때 소용이 없습니다. 단계마다 따로 둡니다.

{{< fig src="/assets/img/posts/s1-actuation/ct-timeouts.png" alt="단계마다 있는 정지 시간" width="660" >}}맨 아래의 Arduino는 노트북이 꺼져도 동작하는 마지막 장치입니다.{{< /fig >}}

## 3. Serial로 보내기

노트북과 Arduino는 USB Serial로 글자를 주고받습니다. 명령은 사람이 읽을 수 있는 한 줄입니다.

```text
TH:300 STN:-250
```

`TH`는 속도, `STN`은 조향입니다. 숫자를 그대로 묶어 보내면 더 짧지만, 글자로 보내면 화면에 찍어 바로 확인할 수 있습니다. 줄바꿈이 한 명령의 끝을 나타내므로 중간이 잘려도 다음 줄부터 다시 맞춰집니다.

Arduino는 이 숫자를 모터 신호로 바꿉니다. 구동 모터는 **PWM**으로 돌립니다. 전원을 아주 빠르게 켜고 끄면서 켜진 시간의 비율로 힘을 조절하는 방법입니다.

## 4. 바퀴를 원하는 각도로

구동 모터는 세기만 정하면 되지만 조향은 **정해진 각도에서 멈춰야** 합니다. S1의 조향 모터는 켜면 계속 도는 DC 모터라 지금 각도를 스스로 알지 못합니다. 그래서 조향축에 **Potentiometer**(돌린 만큼 값이 변하는 저항)를 달아 각도를 잽니다.

{{< fig src="/assets/img/posts/s1-actuation/ct-loop.png" alt="조향의 Feedback Control" >}}잰 값을 다시 입력으로 돌려 쓰는 구조를 Feedback Control이라고 합니다.{{< /fig >}}

센서 값과 각도의 관계는 차마다 다릅니다. 전원을 켤 때 핸들을 양쪽 끝까지 돌려 두 값을 읽고, 그 사이를 직선으로 잇습니다.

$$
\theta = -\theta_{\max} + 2\,\theta_{\max}\,\frac{p - p_{\min}}{p_{\max} - p_{\min}}
$$

{{< fig src="/assets/img/posts/s1-actuation/ct-calib.png" alt="센서 값과 바퀴 각도" width="600" >}}두 끝에서 읽은 값만 있으면 나머지 각도를 계산할 수 있습니다. 센서 값은 예시입니다.{{< /fig >}}

## 5. 떨림 없애기

목표와 1°만 달라도 모터를 켠다면 어떻게 될까요. 모터는 바로 멈추지 못해 조금 지나치고, 센서 값도 조금씩 흔들립니다. 지나치면 반대로 돌리고, 다시 지나치면서 끝없이 떱니다.

해결은 **켜는 기준과 끄는 기준을 다르게** 두는 것입니다. 이런 성질을 Hysteresis라고 합니다. 방의 온도가 1° 바뀔 때마다 켜졌다 꺼지지 않도록 만든 보일러와 같습니다.

{{< fig src="/assets/img/posts/s1-actuation/ct-hysteresis.png" alt="기준이 하나일 때와 둘일 때" >}}코드의 켜고 끄는 규칙에 단순한 모터 모형과 센서 잡음을 넣어 시뮬레이션한 결과. 왼쪽은 기준을 좁게 하나만 두었을 때입니다.{{< /fig >}}

```cpp {filename="S1.ino"}
int error = desired_angle - current_angle;

if (!steer_active) {
  if (abs(error) <= 4) { steerStop(); return; }   // 4도 넘게 벌어져야 켠다
  steer_active = true;
} else if (abs(error) <= 3) {                     // 3도 안으로 들어오면 끈다
  steer_active = false;
  steerStop();
  return;
}
```

떨림이 사라지는 대신 몇 도의 오차는 그냥 둡니다. 정확함을 조금 내주고 안정을 얻는 선택입니다. 남은 오차는 위 단계가 채웁니다. 차가 가운데에서 벗어나면 [차선을 보는 쪽]({{< relref "/fmtc/highschool-camp/lane-detection" >}})에서 조향을 더 요구하기 때문입니다.

## 6. 한계와 문제점

- **작은 조향은 전달되지 않습니다.** 3~4° 안쪽의 명령에는 모터가 반응하지 않아, 곧은 길에서 좌우로 천천히 흔들리는 원인이 될 수 있습니다.
- **속도를 재지 않습니다.** 모터에 주는 힘만 정하므로 배터리 전압, 바닥, 경사에 따라 실제 속도가 달라집니다. 바퀴 Encoder가 있으면 속도도 Feedback Control을 할 수 있습니다.
- **조향 모터를 켜고 끄기만 합니다.** 목표에 가까워질수록 천천히 도는 PID Control을 쓰면 더 빠르고 정확하게 맞출 수 있습니다.
- **가운데가 정확히 정면은 아닙니다.** 두 끝의 중간을 정면으로 정했지만 기계의 좌우가 똑같지 않으면 조금 치우칩니다. 차마다 따로 보정해야 합니다.
