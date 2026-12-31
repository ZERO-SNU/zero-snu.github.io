"""쉬운 코드: 가장 넓게 열린 쪽으로 간다. 받는 것 /scan, 보내는 것 /drive."""
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
import numpy as np


class GapNode(Node):

    def __init__(self):
        super().__init__('gap_node')
        self.max_speed = self.declare_parameter('max_speed', 2.5).value         # 직선에서의 속도 (m/s)
        self.corner_speed = self.declare_parameter('corner_speed', 1.6).value   # 꺾을 때의 속도 (m/s)
        self.look = self.declare_parameter('look', 2.5).value                   # 이보다 멀면 모두 열린 길로 본다 (m)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)
        self.get_logger().info(f'직선 {self.max_speed} m/s, 코너 {self.corner_speed} m/s')

    def on_scan(self, scan):
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        front = np.abs(angle) <= np.pi / 2
        angle, near = angle[front][::4], np.minimum(np.array(scan.ranges)[front][::4], self.look)
        for i, d in enumerate(near.copy()):                                             # 차 폭만큼 장애물을 넓게 본다
            w = int(np.degrees(np.arcsin(min(1.0, 0.3 / d))))
            near[max(0, i - w):i + w + 1] = np.minimum(near[max(0, i - w):i + w + 1], d)
        is_open = np.concatenate(([False], near > near.max() * 0.9, [False]))
        edge = np.flatnonzero(is_open[1:] != is_open[:-1]).reshape(-1, 2)               # 이어진 열린 구간의 시작과 끝
        a, b = max(edge, key=lambda e: e[1] - e[0])
        steer = float((angle[a] + angle[b - 1]) / 2) * 0.7
        speed = self.max_speed if abs(steer) < 0.12 else self.corner_speed

        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.speed, msg.drive.steering_angle = speed, steer
        self.pub.publish(msg)
        self.get_logger().debug(f'열린 구간 {np.degrees(angle[b - 1] - angle[a]):.0f}도, 속도 {speed:.1f}, 조향 {steer:+.2f}')


def main(args=None):
    rclpy.init(args=args)
    node = GapNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
