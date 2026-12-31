---
title: "[차량 제작] 소프트웨어 설치"
linkTitle: "4. 소프트웨어 설치"
short: 설치
description: Ubuntu와 ROS 2
date: 2026-12-31 19:04:00 +0900
tags: [build, hardware]
url: /posts/build-software/
cover: /assets/img/posts/build/wiring.png
images: [/assets/img/posts/build/wiring.png]
math: true
authors: [{name: GANGHEE, link: "https://github.com/GangHeeJo"}]
weight: 4
---

{{% cells %}}
**맞춰야 하는 버전**

Ubuntu **22.04**, ROS 2 **Humble**, JetPack **6**. 하나가 다르면 나머지도 맞지 않는다.
||
**이 글에서 다루는 것**

빈 Jetson에 운영체제를 넣고, 공개된 기본 코드를 빌드하기까지
||
**걸리는 일**

받는 파일이 크다. 유선 인터넷과 Ubuntu가 깔린 다른 PC가 필요하다.
{{% /cells %}}

{{< car3d parts="컴퓨터,VESC USB,라이다 랜선" show="컴퓨터" still="/assets/img/posts/build/car-software.webp" >}}이 글의 모든 프로그램은 이 컴퓨터 안에서 돈다.{{< /car3d >}}

## 1. 버전이 서로 묶여 있다

```mermaid
flowchart LR
  J[JetPack 6<br/>Jetson용 묶음] --> U[Ubuntu 22.04<br/>운영체제] --> R[ROS 2 Humble<br/>프로그램 연결] --> Z[f1tenth_system<br/>차를 움직이는 기본 코드]
```

{{% cells %}}
**JetPack**

NVIDIA가 Jetson용으로 묶어 놓은 운영체제와 GPU 도구
||
**ROS 2**

센서, 위치 추정, 조향 같은 프로그램들이 서로 값을 주고받게 하는 틀
||
**주의: Foxy와 섞지 않는다**

JetPack 5는 Ubuntu 20.04라 ROS 2 Foxy를 쓴다. 이 글의 명령은 Humble 기준이다.
{{% /cells %}}

## 2. 코드의 구성

RoboRacer가 공개한 [f1tenth_system](https://github.com/f1tenth/f1tenth_system)을 쓴다. 센서를 읽고 바퀴를 움직이는 부분까지 들어 있다.

| 프로그램 | 하는 일 |
|---|---|
| `urg_node` | LiDAR의 거리를 `/scan`으로 내보낸다 |
| `vesc_driver` | VESC와 USB로 말한다 |
| `vesc_ackermann` | 속도와 조향각을 VESC의 숫자로 바꾼다 |
| `joy_teleop` | 조이스틱으로 조종한다 |
| `ackermann_mux` | 조이스틱과 자율주행 중 하나를 고른다. 조이스틱이 먼저다 |

스스로 달리는 부분은 이 위에 직접 만든다. `/scan`과 `/odom`을 읽어 `/drive`로 속도와 조향각을 보내면 된다.

## 3. 실제로 설치하기

{{% cells "2fr 3fr" %}}
**1단계. Jetson에 JetPack 6을 넣는다**
||
- Ubuntu 20.04나 22.04가 깔린 PC를 준비한다. 가상 머신은 권하지 않는다.
- J401 보드의 `FC REC`와 `GND` 핀을 점퍼선으로 잇고 전원을 켠 뒤, USB-C로 PC에 연결한다.
- PC에서 `lsusb`를 쳤을 때 `NVidia Corp`가 보이면 준비된 것이다. 점퍼선을 뺀다.
- [Seeed의 J401 설명서](https://wiki.seeedstudio.com/reComputer_J4012_Flash_Jetpack/)에서 JetPack 6.2를 골라 따라 한다. **보드가 J401이므로 NVIDIA 개발 키트용 방법을 그대로 쓰지 않는다.**
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**2단계. ROS 2 Humble을 깐다**

[공식 설치 문서](https://docs.ros.org/en/humble/Installation/Ubuntu-Install-Debs.html)로 저장소를 등록한 다음 실행한다.
||
```bash {filename="Jetson"}
sudo apt update
sudo apt install ros-humble-desktop ros-dev-tools
lsb_release -r             # 22.04
ls /opt/ros                # humble
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**3단계. VESC의 이름을 고정한다**

USB 장치는 꽂는 순서에 따라 이름이 바뀐다. 늘 `/dev/sensors/vesc`로 보이게 한다.
||
```bash {filename="Jetson"}
sudo tee /etc/udev/rules.d/99-vesc.rules <<'RULE'
KERNEL=="ttyACM[0-9]*", ACTION=="add", ATTRS{idVendor}=="0483", ATTRS{idProduct}=="5740", MODE="0666", GROUP="dialout", SYMLINK+="sensors/vesc"
RULE
sudo udevadm control --reload-rules && sudo udevadm trigger
ls -l /dev/sensors/vesc
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**4단계. 코드를 받는다**

필요한 다른 프로그램은 `rosdep`이 찾아서 깐다.
||
```bash {filename="Jetson"}
source /opt/ros/humble/setup.bash
mkdir -p ~/f1tenth_ws/src && cd ~/f1tenth_ws/src
git clone --branch humble-devel https://github.com/f1tenth/f1tenth_system.git
cd f1tenth_system
git submodule update --init --recursive --remote
cd ~/f1tenth_ws
sudo rosdep init           # 처음 한 번만
rosdep update --include-eol --rosdistro=humble
rosdep install --include-eol --from-paths src -i -y --rosdistro=humble
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**5단계. 빌드한다**

다음부터 터미널을 열 때마다 저절로 준비되도록 `.bashrc`에 적어 둔다.
||
```bash {filename="Jetson"}
cd ~/f1tenth_ws && colcon build
echo 'source /opt/ros/humble/setup.bash' >> ~/.bashrc
echo 'source ~/f1tenth_ws/install/setup.bash' >> ~/.bashrc
source ~/.bashrc
```
{{% /cells %}}

{{% cells "2fr 3fr" %}}
**6단계. 켜 본다**

바퀴를 띄운 채로 켠다. 오류 없이 `/scan`과 `/odom`이 목록에 보이면 끝이다.
||
```bash {filename="터미널 1"}
ros2 launch f1tenth_stack bringup_launch.py
```

```bash {filename="터미널 2"}
ros2 topic list
```
{{% /cells %}}

## 4. 잘 안 될 때

| 증상 | 먼저 볼 것 |
|---|---|
| `/opt/ros/humble`이 없다 | 2단계, Ubuntu가 22.04인지 |
| `asio_cmake_module`이 없다는 오류 | `sudo apt install ros-humble-asio-cmake-module` 후 다시 빌드 |
| `/dev/sensors/vesc`가 없다 | USB를 뽑았다 꽂고, 3단계의 규칙을 다시 본다 |
| 패키지를 못 찾는다 | 새 터미널에서 `source ~/f1tenth_ws/install/setup.bash` |

## 5. 한계와 문제점

{{% cells %}}
**시스템 업데이트를 조심한다**

Jetson에서 전체 업데이트를 하면 부팅이 안 될 수 있다. 대회 전에는 하지 않는다.
||
**스스로 달리지는 않는다**

여기까지는 차를 움직이는 바탕이다. 위치를 찾고 길을 정하는 방법은 [29th RoboRacer 연재]({{< relref "/projects/rr29" >}})에서 설명한다.
{{% /cells %}}
