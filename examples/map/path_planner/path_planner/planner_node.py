"""Example "map", node 1 of 2: path planning.

Finds the middle line between the walls on /map and gives every point a speed.
    /planner/waypoints   the 3.5 m of the line around the car, sent all the time (used by path_tracker)
    /global_waypoints    the whole lap, sent once. You can see it on the Drive map
"""
from f110_msgs.msg import Wpnt, WpntArray
from nav_msgs.msg import OccupancyGrid, Odometry
import numpy as np
import rclpy
from rclpy.node import Node
from rclpy.qos import DurabilityPolicy, QoSProfile
from scipy import ndimage


def middle_line(free, res, x, y, yaw, step=0.1):
    """Start at the car and follow the place farthest from the walls for one lap. Returns points in map cells."""
    far = ndimage.gaussian_filter(ndimage.distance_transform_edt(free), 1.0)
    turn = np.radians(np.arange(-50, 51, 2))
    points, ahead = [], 0.6 / res
    for i in range(2000):
        a = yaw + turn
        px, py = x + ahead * np.cos(a), y + ahead * np.sin(a)
        room = np.mean([ndimage.map_coordinates(far, (y + (py - y) * q, x + (px - x) * q), order=1) for q in (0.4, 0.7, 1.0)], axis=0)
        yaw = a[np.argmax(room - 0.02 * np.abs(np.degrees(turn)))] * 0.4 + yaw * 0.6
        x, y = x + step / res * np.cos(yaw), y + step / res * np.sin(yaw)
        side = np.linspace(-1.0, 1.0, 41) / res                            # measure sideways and pull the point to the middle
        sx, sy = x - side * np.sin(yaw), y + side * np.cos(yaw)
        room = ndimage.map_coordinates(far, (sy, sx), order=1)
        room[np.abs(side) > far[int(y), int(x)] + 4] = 0
        k = int(np.argmax(room))
        x, y = x + 0.3 * (sx[k] - x), y + 0.3 * (sy[k] - y)
        points.append((x, y))
        if i > 60 and np.hypot(x - points[20][0], y - points[20][1]) < step / res:
            return np.array(points[20:])
    raise RuntimeError('could not find a full lap')


class Planner(Node):

    def __init__(self):
        super().__init__('path_planner')
        self.top = self.declare_parameter('max_speed', 4.0).value        # top speed (m/s)
        self.grip = self.declare_parameter('grip', 2.8).value            # sideways acceleration used in corners (m/s^2)
        self.brake = self.declare_parameter('brake', 2.0).value          # braking before corners (m/s^2)
        self.grid = self.line = None
        self.pub = self.create_publisher(WpntArray, '/planner/waypoints', 1)
        self.pub_all = self.create_publisher(WpntArray, '/global_waypoints', QoSProfile(depth=1, durability=DurabilityPolicy.TRANSIENT_LOCAL))
        self.create_subscription(OccupancyGrid, '/map', self.on_map, QoSProfile(depth=1, durability=DurabilityPolicy.TRANSIENT_LOCAL))
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)

    def on_map(self, grid):
        self.grid = grid
        self.get_logger().info(f'map received: {grid.info.width} x {grid.info.height} cells')

    def make(self, x, y, yaw):
        info = self.grid.info
        free = np.array(self.grid.data).reshape(info.height, info.width) == 0
        ox, oy, res = info.origin.position.x, info.origin.position.y, info.resolution
        line = middle_line(free, res, (x - ox) / res, (y - oy) / res, yaw)
        line = ndimage.gaussian_filter1d(line, 3.0, axis=0, mode='wrap') * res + (ox, oy)
        n = len(line)
        u, v = line - np.roll(line, 4, 0), np.roll(line, -4, 0) - line
        bend = np.abs(np.arctan2(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0], (u * v).sum(1))) / np.hypot(*u.T)
        speed = np.minimum(self.top, np.sqrt(self.grip / np.maximum(bend, 0.05)))
        gap = np.hypot(*(np.roll(line, -1, 0) - line).T)
        for i in range(2 * n - 1, -1, -1):                               # backwards: only as fast as we can brake to the speed of the next point
            speed[i % n] = min(speed[i % n], np.sqrt(speed[(i + 1) % n] ** 2 + 2 * self.brake * gap[i % n]))
        self.get_logger().info(f'line ready: {gap.sum():.1f} m, speed {speed.min():.1f} to {speed.max():.1f} m/s')
        return line, speed

    def on_odom(self, odom):
        if self.grid is None:
            return
        p, q = odom.pose.pose.position, odom.pose.pose.orientation
        if self.line is None:
            self.line, self.speed = self.make(p.x, p.y, 2 * np.arctan2(q.z, q.w))
            self.pub_all.publish(self.pack(odom, range(len(self.line))))
        i, n = int(np.argmin(((self.line - (p.x, p.y)) ** 2).sum(1))), len(self.line)
        self.pub.publish(self.pack(odom, [(i + k) % n for k in range(-3, 32)]))

    def pack(self, odom, index):
        out = WpntArray()
        out.header.stamp, out.header.frame_id = odom.header.stamp, 'map'
        out.wpnts = [Wpnt(id=k, x_m=float(self.line[j][0]), y_m=float(self.line[j][1]), vx_mps=float(self.speed[j])) for k, j in enumerate(index)]
        return out


def main(args=None):
    rclpy.init(args=args)
    node = Planner()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
