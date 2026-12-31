"""제어: /planner/waypoints 의 조금 앞의 점을 향해 꺾는다(Pure Pursuit). 상자가 길을 막으면 길을 옆으로 옮긴다."""
from ackermann_msgs.msg import AckermannDriveStamped
from f110_msgs.msg import WpntArray
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry, Path
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


class Tracker(Node):

    def __init__(self):
        super().__init__('path_tracker')
        self.ahead = self.declare_parameter('ahead', 0.9).value                 # 목표점까지의 기본 거리 (m)
        self.ahead_speed = self.declare_parameter('ahead_speed', 0.18).value    # 빠를수록 더 멀리 보는 정도 (초)
        self.room = self.declare_parameter('room', 0.4).value                   # 길에서 물체까지 남길 거리 (m). 차 절반 폭은 0.155
        self.slow = self.declare_parameter('slow', 2.5).value                   # 비켜 갈 때의 속도 (m/s)
        self.path = self.hits = None
        self.side = 0.0                                                         # 지금 길을 옮긴 거리 (m, 왼쪽이 +)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.pub_path = self.create_publisher(Path, '/tracker/path', 1)              # 실제로 따라가는 길. Query 지도에 보인다
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)
        self.create_subscription(WpntArray, '/planner/waypoints', self.on_path, 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)

    def on_scan(self, scan):
        angle, dist = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges)), np.array(scan.ranges)
        near = (dist < 5.0) & (np.arange(len(dist)) % 4 == 0)
        self.hits = np.column_stack((0.165 + dist[near] * np.cos(angle[near]), dist[near] * np.sin(angle[near])))    # 차에서 본 x, y

    def avoid(self, x, y, yaw):
        """길이 막혔으면 옆으로 옮긴 길을 돌려준다. 0.1 m 씩 옮겨 보며 물체에서 room 보다 먼 것 중 지금과 가장 가까운 것을 고른다."""
        path = self.path[:, :2]
        c, s = np.cos(yaw), np.sin(yaw)
        hits = self.hits @ np.array([[c, s], [-s, c]]) + (x, y)
        along = np.gradient(path, axis=0)
        left = np.column_stack((-along[:, 1], along[:, 0])) / np.hypot(*along.T)[:, None]
        shift = np.arange(-8, 9) * 0.1
        moved = path[:, None] + shift[None, :, None] * left[:, None]                       # (길의 점, 옮긴 거리, xy)
        gap = np.hypot(*(moved[:, :, None] - hits).transpose(3, 0, 1, 2)).min(2)            # 가장 가까운 물체까지
        bad = np.flatnonzero(gap[:, 8] < self.room)
        if not len(bad):
            self.side = 0.0
            return path, False
        gap = gap[max(0, bad[0] - 3):bad[0] + 8].min(0)
        ok = gap > self.room
        k = np.argmin(np.where(ok, np.abs(shift - self.side), 9)) if ok.any() else np.argmax(gap)
        self.side = shift[k]
        self.get_logger().info(f'길이 막혀 {self.side:+.1f} m 옮긴다', throttle_duration_sec=1.0)
        return moved[:, k], True

    def show(self, path, stamp):
        out = Path()
        out.header.stamp, out.header.frame_id = stamp, 'map'
        for x, y in path:
            p = PoseStamped()
            p.pose.position.x, p.pose.position.y = float(x), float(y)
            out.poses.append(p)
        self.pub_path.publish(out)

    def on_path(self, msg):
        self.path = np.array([(w.x_m, w.y_m, w.vx_mps) for w in msg.wpnts])

    def on_odom(self, odom):
        if self.path is None or self.hits is None:
            return
        p, q, v = odom.pose.pose.position, odom.pose.pose.orientation, odom.twist.twist.linear.x
        yaw, far = 2 * np.arctan2(q.z, q.w), self.ahead + self.ahead_speed * v
        path, blocked = self.avoid(p.x, p.y, yaw)
        self.show(path, odom.header.stamp)
        d = np.hypot(path[:, 0] - p.x, path[:, 1] - p.y)
        k = int(np.argmax(d >= far)) if (d >= far).any() else len(d) - 1
        turn = np.arctan2(path[k, 1] - p.y, path[k, 0] - p.x) - yaw
        speed = self.path[min(len(d) - 1, int(v * 2)), 2]                       # 속도가 늦게 따라오니 0.2초 앞의 속도를 명령한다
        if blocked:
            speed = min(speed, self.slow)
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
