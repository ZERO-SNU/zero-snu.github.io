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

{{% cells %}}
**남은 것은 숫자 두 개**

판단이 끝나면 속도와 조향이 나온다. 바퀴를 돌리기까지는 몇 단계를 더 거친다.
||
**이 글에서 다루는 것**

**명령이 노트북에서 Arduino를 거쳐 바퀴로 가는 길**과, 그 길이 끊겼을 때 차를 멈추는 방법
{{% /cells %}}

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

사람이 언제든 개입할 수 있어야 한다. `cmd_mux`는 수동, 자동, 정지 가운데 하나만 통과시키는 문이다. Multiplexer의 줄임말이다.

{{% cells %}}
**정지 상태로 시작한다**

켜자마자 달리는 일이 없다.
||
**모드를 바꾸면 0.2초 멈춘다**

앞 모드의 마지막 명령이 남아 튀어 나가는 것을 막는다.
||
**명령이 끊기면 멈춘다**

마지막 명령을 계속 쓰지 않는다.
{{% /cells %}}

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

{{% cells "2fr 3fr" %}}
**Watchdog**

프로그램이 죽거나 선이 빠지면 "멈춰"도 보낼 수 없다. 받는 쪽이 **한동안 소식이 없으면 스스로 멈춘다**.

**단계마다 따로 둔다**

한 곳에만 두면 그 아래가 끊겼을 때 소용이 없다. Arduino는 노트북이 꺼져도 동작하는 마지막 안전장치다.
||
| 끊긴 곳 | 멈추는 곳 |
| --- | --- |
| 카메라 | 차로 유지 Node |
| 차로 유지 Node | 판단 Node |
| 판단 Node | `cmd_mux` |
| 노트북 | Arduino |
{{% /cells %}}

## 3. Serial로 보내기

{{% cells %}}
**사람이 읽을 수 있는 한 줄**

```text
TH:300 STN:-250
```

`TH`는 속도, `STN`은 조향이다. USB Serial로 보낸다.
||
**글자로 보내는 이유**

화면에 찍어 바로 확인할 수 있다. 줄바꿈이 명령의 끝이므로 중간이 잘려도 다음 줄부터 다시 맞춰진다.
||
**PWM**

Arduino가 구동 모터를 돌리는 방법이다. 전원을 아주 빠르게 켜고 끄면서 켜진 시간의 비율로 힘을 조절한다.
{{% /cells %}}

## 4. 바퀴를 원하는 각도로

{{% cells "3fr 2fr" %}}
{{< fig src="/assets/img/posts/s1-actuation/ct-loop.png" alt="조향의 Feedback Control" >}}잰 값을 다시 입력으로 돌려 쓰는 구조를 Feedback Control이라고 한다.{{< /fig >}}
||
**조향은 정해진 각도에서 멈춰야 한다**

조향 모터는 켜면 계속 도는 DC 모터라 지금 각도를 모른다. 조향축에 **Potentiometer**(돌린 만큼 값이 변하는 저항)를 달아 잰다.

**켤 때마다 맞춘다**

센서 값과 각도의 관계는 차마다 다르다. 핸들을 양쪽 끝까지 돌려 두 값을 읽고, 그 가운데를 정면으로 정한다.
{{% /cells %}}

## 5. 떨림 없애기

{{< fig src="/assets/img/posts/s1-actuation/ct-hysteresis.png" alt="기준이 하나일 때와 둘일 때" >}}코드의 켜고 끄는 규칙에 단순한 모터 모형과 센서 잡음을 넣어 시뮬레이션한 결과. 왼쪽은 기준을 좁게 하나만 두었을 때다.{{< /fig >}}

{{% cells %}}
**떨리는 이유**

목표와 조금만 달라도 모터를 켜면, 조금 지나치고 반대로 돌리고 다시 지나친다. 센서 값도 조금씩 흔들린다.
||
**Hysteresis**

**켜는 기준과 끄는 기준을 다르게** 둔다. 온도가 1° 바뀔 때마다 켜졌다 꺼지지 않도록 만든 보일러와 같다.
||
**작은 오차는 그냥 둔다**

정확함을 조금 내주고 안정을 얻는다. 가운데에서 벗어나면 [차선을 보는 쪽]({{< relref "/projects/fmtc-camp/lane-detection" >}})에서 조향을 더 요구한다.
{{% /cells %}}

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

## 6. 실제로 바퀴 움직여 보기

처음에는 **바퀴를 바닥에서 띄워 놓고** 한다.

{{% cells "2fr 3fr" %}}
**1단계. Arduino에 프로그램을 넣는다**
||
- Arduino IDE에서 보드를 `Arduino Mega 2560`으로 고른다.
- `Arduino/S1/S1.ino`를 업로드한다.
- 노트북의 주행 프로그램이 켜져 있으면 USB를 먼저 차지해 업로드가 되지 않는다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. 조향 보정을 확인한다**

주행 프로그램을 켜면 핸들이 양쪽 끝까지 돌고 가운데로 온다.
||
```bash
grep CALIB ~/s1_logs/launch.log
```

- `CALIB:DONE`: 성공
- `CALIB:FAILED`: 달리지 않고 조향 센서의 배선부터 본다.
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. 명령이 나가는지 본다**
||
```bash
ros2 topic echo /cmd_out      # cmd_mux가 고른 최종 명령
```

`linear.x`가 속도, `angular.z`가 조향이다. 정지 상태로 잠시 두면 아무것도 나오지 않는 것이 정상이다. 출발시키면 값이 나오고 바퀴가 돈다.
{{% /cells %}}

{{% cells %}}
**노트북: 정수로 바꿔 한 줄로 보낸다**

```python {filename="serial_sender.py"}
lin = clamp(float(msg.linear.x), -1.0, 1.0)
# 아주 작은 속도는 0으로 본다
th = 0 if abs(lin) < self.th_th else int(round(lin * self.th_scale))

stn = int(clamp(int(round(msg.angular.z)), -self.stn_max, self.stn_max))
if abs(stn) < self.stn_deadzone:       # 아주 작은 조향도 0으로 본다
    stn = 0
self.send_th_stn(th, stn)              # "TH:300 STN:-250"
```
||
**Arduino: 숫자를 꺼내고 받은 시각을 적는다**

```cpp {filename="S1.ino"}
int matched = sscanf(s, "TH:%d STN:%d", &th, &stn);
if (matched == 2) {
  last_packet_ms = millis();                          // 마지막으로 받은 시각
  cmd_th = clampi(th, -TH_MAX, TH_MAX);
  target_angle_deg = stnToAngleDeg(clampi(stn, -STN_MAX, STN_MAX));
}

// loop() 안에서 계속 확인한다
if (millis() - last_packet_ms > PACKET_TIMEOUT_MS) {
  driveStop();
  steerStop();
}
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 속도를 조절한다**

`th_scale`은 전체 속도의 배율이다. 달리는 중에도 바꿀 수 있다.
||
```bash
ros2 param set /serial_sender th_scale 450      # 0 ~ 1000
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**5단계. 끊겼을 때 멈추는지 시험한다**
||
바퀴가 도는 동안 USB 선을 뽑는다. 2초쯤 뒤에 바퀴가 멈춰야 한다. 바닥에 내려놓기 전에 반드시 확인한다.
{{% /cells %}}

## 7. 한계와 문제점

{{% cells %}}
**작은 조향은 전달되지 않는다**

기준보다 작은 명령에는 모터가 반응하지 않아, 곧은 길에서 좌우로 천천히 흔들리는 원인이 될 수 있다.
||
**속도를 재지 않는다**

힘만 정하므로 배터리 전압, 바닥, 경사에 따라 실제 속도가 달라진다. 바퀴 Encoder가 있으면 속도도 Feedback Control을 할 수 있다.
{{% /cells %}}

{{% cells %}}
**조향 모터를 켜고 끄기만 한다**

목표에 가까워질수록 천천히 도는 PID Control을 쓰면 더 빠르고 정확하게 맞출 수 있다.
||
**가운데가 정확히 정면은 아니다**

기계의 좌우가 똑같지 않으면 조금 치우친다. 차마다 따로 보정해야 한다.
{{% /cells %}}
