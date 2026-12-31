"""제어: /planner/waypoints 의 조금 앞의 점을 향해 꺾는다(Pure Pursuit). 앞이 막히면 천천히 간다."""
from ackermann_msgs.msg import AckermannDriveStamped
from f110_msgs.msg import WpntArray
from nav_msgs.msg import Odometry
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


class Tracker(Node):

    def __init__(self):
        super().__init__('path_tracker')
        self.ahead = self.declare_parameter('ahead', 0.9).value                 # 목표점까지의 기본 거리 (m)
        self.ahead_speed = self.declare_parameter('ahead_speed', 0.18).value    # 빠를수록 더 멀리 보는 정도 (초)
        self.stop = self.declare_parameter('stop', 0.6).value                   # 앞이 이보다 가까우면 천천히 간다 (m)
        self.path, self.front = None, 10.0
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)
        self.create_subscription(WpntArray, '/planner/waypoints', self.on_path, 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)

    def on_scan(self, scan):
        n = len(scan.ranges)
        self.front = min(scan.ranges[n // 2 - 40:n // 2 + 41])

    def on_path(self, msg):
        self.path = np.array([(w.x_m, w.y_m, w.vx_mps) for w in msg.wpnts])

    def on_odom(self, odom):
        if self.path is None:
            return
        p, q, v = odom.pose.pose.position, odom.pose.pose.orientation, odom.twist.twist.linear.x
        far = self.ahead + self.ahead_speed * v
        d = np.hypot(self.path[:, 0] - p.x, self.path[:, 1] - p.y)
        k = int(np.argmax(d >= far)) if (d >= far).any() else len(d) - 1
        turn = np.arctan2(self.path[k, 1] - p.y, self.path[k, 0] - p.x) - 2 * np.arctan2(q.z, q.w)
        speed = self.path[min(len(d) - 1, int(v * 2)), 2]                       # 속도가 늦게 따라오니 0.2초 앞의 속도를 명령한다
        if self.front < self.stop:
            speed = 0.8
            self.get_logger().warn(f'앞이 {self.front:.2f} m 로 가깝다', throttle_duration_sec=1.0)
        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.speed, msg.drive.steering_angle = float(speed), float(np.arctan(0.324 * 2 * np.sin(turn) / far))
        self.pub.publish(msg)
        self.get_logger().debug(f'목표 {far:.2f} m 앞, 속도 {speed:.1f}, 조향 {msg.drive.steering_angle:+.2f}')


def main(args=None):
    rclpy.init(args=args)
    node = Tracker()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
