"""빠른 코드: 장애물을 차 폭만큼 부풀리고, 멀리 갈 수 있는 쪽으로 가며, 멈출 수 있는 거리에 맞춰 속도를 정한다."""
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from nav_msgs.msg import Odometry
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
import numpy as np


class FastNode(Node):

    def __init__(self):
        super().__init__('fast_node')
        self.margin = self.declare_parameter('margin', 0.30).value   # 장애물을 부풀리는 반지름 (m). 차 절반 폭은 0.155
        self.brake = self.declare_parameter('brake', 2.5).value      # 믿고 쓰는 감속 (m/s^2)
        self.grip = self.declare_parameter('grip', 3.2).value        # 코너에서 쓰는 옆 가속 (m/s^2)
        self.top = self.declare_parameter('max_speed', 4.5).value    # 최고 속도 (m/s)
        self.last, self.speed = 0.0, 0.0
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def on_odom(self, odom):
        self.speed = odom.twist.twist.linear.x

    def on_scan(self, msg):
        angle = msg.angle_min + msg.angle_increment * np.arange(len(msg.ranges))
        front = np.abs(angle) <= np.pi / 2
        angle, scan = angle[front][::4], np.array(msg.ranges)[front][::4]     # 1도에 하나면 충분하다
        n, free = len(scan), scan.copy()
        for i in np.argsort(-scan):                                           # 먼 것부터, 가까운 것이 덮어쓴다
            w = int(np.degrees(np.arcsin(min(1.0, self.margin / max(scan[i], self.margin)))))
            a, b = max(0, i - w), min(n, i + w + 1)
            free[a:b] = np.minimum(free[a:b], scan[i])
        score = np.minimum(free, 5.0) - 0.5 * np.abs(angle) - 0.4 * np.abs(angle - self.last)
        good, k = score > score.max() - 0.25, int(np.argmax(score))           # 멀리 열린 곳, 덜 꺾는 곳, 방금 가던 곳
        a = b = k
        while a > 0 and good[a - 1]:
            a -= 1
        while b < n - 1 and good[b + 1]:
            b += 1
        target = self.last = float(angle[a:b + 1].mean())
        ahead = min(2.2, max(0.9, 0.35 * self.speed + 0.5))
        steer = float(np.arctan(0.324 * 2 * np.sin(target) / ahead))          # 목표점을 지나는 원
        mid = n // 2
        room = max(0.0, float(free[mid - 10:mid + 11].min() if abs(target) < 0.3 else free[k]) - 0.35)
        bend = abs(np.tan(steer)) / 0.324
        speed = min(self.top, 0.8 + float(np.sqrt(2 * self.brake * room)), float(np.sqrt(self.grip / max(bend, 0.05))))

        out = AckermannDriveStamped()
        out.header.stamp = self.get_clock().now().to_msg()
        out.drive.speed, out.drive.steering_angle = speed, steer
        self.pub.publish(out)
        self.get_logger().debug(f'앞 여유 {room:.1f} m, 목표 {np.degrees(target):+.0f}도, 속도 {speed:.1f}')


def main(args=None):
    rclpy.init(args=args)
    node = FastNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
