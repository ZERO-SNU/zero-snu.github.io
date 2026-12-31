"""ZERO Race 스켈레톤. TODO 1~4 를 채우면 트랙을 돈다. 지금은 곧게만 가서 벽에 닿는다.

on_scan 이 1초에 40번 불리고, 아래 네 함수를 차례로 부른다.
  look  ->  avoid  ->  choose  ->  steer, speed
"""
import numpy as np
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


class DriveNode(Node):

    def __init__(self):
        super().__init__('drive_node')
        # config/race.yaml 의 숫자를 읽는다. 새 숫자가 필요하면 여기와 yaml 에 한 줄씩 더한다.
        self.max_speed = self.declare_parameter('max_speed', 1.5).value
        self.min_speed = self.declare_parameter('min_speed', 1.0).value
        self.margin = self.declare_parameter('margin', 0.3).value
        self.steer_gain = self.declare_parameter('steer_gain', 0.7).value
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def look(self, scan):
        """[완성] 앞쪽 180도를 1도 간격으로 고른다.
        돌려주는 것: angle(rad, 정면이 0, 왼쪽이 +)과 dist(m). 둘 다 181개쯤이고 오른쪽에서 왼쪽 순서다."""
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        front = np.abs(angle) <= np.pi / 2
        return angle[front][::4], np.array(scan.ranges)[front][::4]

    def avoid(self, angle, dist):
        """TODO 1. 장애물을 차 폭만큼 넓게 본다. 그러지 않으면 모서리에 옆구리가 닿는다.
        힌트: i 번째 물체는 앞뒤로 w = arcsin(margin / dist[i]) 만큼의 각도를 가린다(1칸이 1도).
              그 안의 거리는 dist[i] 보다 클 수 없다. np.minimum 을 쓴다."""
        free = dist.copy()
        # ---- 여기를 채운다 ----

        # ----------------------
        return free

    def choose(self, angle, free):
        """TODO 2. 어느 쪽으로 갈지 정한다. 돌려주는 것: 목표 방향(rad).
        힌트: 가장 먼 거리의 90% 보다 먼 칸이 '열린 칸'이다. 3 m 보다 먼 거리는 모두 3 m 로 보면 덜 흔들린다.
              열린 칸이 이어진 구간 중 가장 긴 것을 찾아 그 가운데로 간다."""
        target = 0.0
        # ---- 여기를 채운다 ----

        # ----------------------
        return target

    def steer(self, target):
        """TODO 3. 목표 방향을 조향각(rad)으로 바꾼다. 왼쪽이 +, 최대 0.33.
        힌트: steer_gain 을 곱하는 것으로 시작한다. 그다음에는 Pure Pursuit 를 써 본다."""
        return 0.0

    def speed(self, target, free):
        """TODO 4. 속도(m/s)를 정한다.
        힌트: 많이 꺾을 때는 min_speed, 거의 곧을 때는 max_speed. 앞이 가까우면 미리 줄인다."""
        return self.min_speed

    def on_scan(self, scan):
        """[완성] 네 함수를 부르고 /drive 로 보낸다."""
        angle, dist = self.look(scan)
        free = self.avoid(angle, dist)
        target = self.choose(angle, free)
        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.steering_angle = float(self.steer(target))
        msg.drive.speed = float(self.speed(target, free))
        self.pub.publish(msg)
        self.get_logger().debug(f'목표 {np.degrees(target):+.0f}도, 정면 {free[len(free) // 2]:.1f} m, 속도 {msg.drive.speed:.1f}')


def main(args=None):
    rclpy.init(args=args)
    node = DriveNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
