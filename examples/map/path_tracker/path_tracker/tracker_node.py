"""Example "map", node 2 of 2: control.

Steers toward a point a little ahead on /planner/waypoints (Pure Pursuit).
If a box blocks the line, it makes a smooth path around the box (Frenet).
"""
from ackermann_msgs.msg import AckermannDriveStamped
from f110_msgs.msg import WpntArray
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import Odometry, Path
import numpy as np
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


def along(line, p):
    """Closest place to p on a line of points. Returns: distance from the start, the point, the direction there."""
    v = np.diff(line, axis=0)
    size = np.hypot(*v.T)
    q = np.clip(((p - line[:-1]) * v).sum(1) / size ** 2, 0, 1)
    near = line[:-1] + q[:, None] * v
    k = int(np.argmin(((near - p) ** 2).sum(1)))
    return size[:k].sum() + q[k] * size[k], near[k], v[k] / size[k]


class Tracker(Node):

    def __init__(self):
        super().__init__('path_tracker')
        self.ahead = self.declare_parameter('ahead', 0.9).value                 # basic distance to the target point (m)
        self.ahead_speed = self.declare_parameter('ahead_speed', 0.18).value    # look farther when faster (s)
        self.room = self.declare_parameter('room', 0.4).value                   # space to keep from objects (m). Half of the car width is 0.155
        self.slow = self.declare_parameter('slow', 2.5).value                   # speed while avoiding (m/s)
        self.stick = self.declare_parameter('stick', 0.6).value                 # how much the path start is pulled to the car (0 to 1)
        self.path = self.hits = self.last = None                                # last: the path made just before
        self.side = 0.0                                                         # distance to the side of the raceline (m, + is left)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.pub_path = self.create_publisher(Path, '/tracker/path', 1)              # the path we really follow, shown on the Drive map
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)
        self.create_subscription(WpntArray, '/planner/waypoints', self.on_path, 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)

    def on_scan(self, scan):
        angle, dist = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges)), np.array(scan.ranges)
        near = (dist < 3.5) & (np.arange(len(dist)) % 6 == 0)
        self.hits = np.column_stack((0.165 + dist[near] * np.cos(angle[near]), dist[near] * np.sin(angle[near])))    # x, y seen from the car

    def avoid(self, x, y, yaw):
        """Draw the sideways distance d as a curve over the forward distance s. Make many candidates and take the best.
        Returns: points of the path, speed at each point, whether we are avoiding something."""
        line, car = self.path[:, :2], np.array([x, y])
        dist = np.append(0.0, np.cumsum(np.hypot(*np.diff(line, axis=0).T)))
        start = along(line, car)[0]
        s = np.arange(0.0, 2.75, 0.1)                                                      # 2.7 m ahead
        base = np.column_stack([np.interp(start + s, dist, line[:, i]) for i in (0, 1)])
        speed = np.interp(start + s, dist, self.path[:, 2])
        t = np.gradient(base, axis=0)
        t /= np.hypot(*t.T)[:, None]
        left = np.column_stack((-t[:, 1], t[:, 0]))
        # Start between the last path and the car. Only the car: position noise shakes the path. Only the last path: it drifts away from the car
        point, way = car, np.array([np.cos(yaw), np.sin(yaw)])
        if self.last is not None:
            _, near, tangent = along(self.last, car)
            if np.hypot(*(near - car)) < 0.25:
                point, way = near + self.stick * (car - near), tangent + self.stick * (way - tangent)
        d0, slope = (point - base[0]) @ left[0], np.clip((way @ left[0]) / max(way @ t[0], 0.3), -0.8, 0.8)
        # Candidates: move sideways by end within 1.0 m or 1.8 m, on a smooth 5th order curve
        end, length = [q.ravel() for q in np.meshgrid(np.arange(-8, 9) * 0.1, (1.0, 1.8))]
        u = np.minimum(s[:, None] / length, 1.0)
        a, b = end - d0 - slope * length, -slope * length
        d = d0 + slope * length * u + (10 * a - 4 * b) * u ** 3 + (7 * b - 15 * a) * u ** 4 + (6 * a - 3 * b) * u ** 5
        way_xy = base[:, None] + d[:, :, None] * left[:, None]                             # (point, candidate, xy)
        c, n = np.cos(yaw), np.sin(yaw)
        hits = self.hits @ np.array([[c, n], [-n, c]]) + car
        q = way_xy[::2]                                                                    # distance to the closest object, every 0.2 m
        gap = np.sqrt(((q[:, :, None, 0] - hits[:, 0]) ** 2 + (q[:, :, None, 1] - hits[:, 1]) ** 2).min(2))
        close = np.clip(self.room - gap, 0, None) / self.room
        bend = np.abs(np.diff(d, 2, axis=0)).max(0) / 0.01
        cost = 60 * (close ** 2).mean(0) + 30 * np.clip(0.24 - gap.min(0), 0, None) / 0.24 + 0.5 * np.abs(end) + 1.2 * np.abs(end - self.side) + 0.08 * bend
        k = int(np.argmin(cost))
        self.side = float(end[k])
        self.last = way_xy[:, k]
        blocked = abs(self.side) > 0.05
        if blocked:
            self.get_logger().info(f'line blocked, moving {self.side:+.1f} m to the side', throttle_duration_sec=1.0)
        return self.last, speed, blocked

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
        path, fast, blocked = self.avoid(p.x, p.y, yaw)
        self.show(path, odom.header.stamp)
        d = np.hypot(path[:, 0] - p.x, path[:, 1] - p.y)
        k = int(np.argmax(d >= far)) if (d >= far).any() else len(d) - 1
        turn = np.arctan2(path[k, 1] - p.y, path[k, 0] - p.x) - yaw
        speed = fast[min(len(d) - 1, int(v * 2))]                               # the car reacts late, so command the speed of 0.2 s ahead
        if blocked:
            speed = min(speed, self.slow)
        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.speed, msg.drive.steering_angle = float(speed), float(np.arctan(0.324 * 2 * np.sin(turn) / far))
        self.pub.publish(msg)
        self.get_logger().debug(f'target {far:.2f} m ahead, speed {speed:.1f} m/s, steer {msg.drive.steering_angle:+.2f}')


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
