"""Example "fast": one node, LiDAR only, no map.

Same idea as the skeleton (avoid, choose, steer, speed), with two additions:
    choose  scores every direction: far is good, turning is bad, leaving the last direction is bad
    speed   drives only as fast as the car can still stop or hold the corner
"""
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from nav_msgs.msg import Odometry
from rclpy.node import Node
from sensor_msgs.msg import LaserScan
import numpy as np


class FastNode(Node):

    def __init__(self):
        super().__init__('fast_node')
        self.margin = self.declare_parameter('margin', 0.30).value   # extra radius around obstacles (m). Half of the car width is 0.155
        self.brake = self.declare_parameter('brake', 2.5).value      # braking we rely on (m/s^2)
        self.grip = self.declare_parameter('grip', 3.2).value        # sideways acceleration used in corners (m/s^2)
        self.top = self.declare_parameter('max_speed', 4.5).value    # top speed (m/s)
        self.last, self.speed = 0.0, 0.0
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def on_odom(self, odom):
        self.speed = odom.twist.twist.linear.x

    def on_scan(self, msg):
        angle = msg.angle_min + msg.angle_increment * np.arange(len(msg.ranges))
        front = np.abs(angle) <= np.pi / 2
        angle, scan = angle[front][::4], np.array(msg.ranges)[front][::4]     # one beam per degree is enough
        n, free = len(scan), scan.copy()
        for i in np.argsort(-scan):                                           # TODO 1: far beams first, so near obstacles overwrite them
            w = int(np.degrees(np.arcsin(min(1.0, self.margin / max(scan[i], self.margin)))))
            a, b = max(0, i - w), min(n, i + w + 1)
            free[a:b] = np.minimum(free[a:b], scan[i])
        score = np.minimum(free, 5.0) - 0.5 * np.abs(angle) - 0.4 * np.abs(angle - self.last)
        good, k = score > score.max() - 0.25, int(np.argmax(score))           # TODO 2: far, straight, and close to the last direction
        a = b = k
        while a > 0 and good[a - 1]:
            a -= 1
        while b < n - 1 and good[b + 1]:
            b += 1
        target = self.last = float(angle[a:b + 1].mean())
        ahead = min(2.2, max(0.9, 0.35 * self.speed + 0.5))
        steer = float(np.arctan(0.324 * 2 * np.sin(target) / ahead))          # TODO 3: circle through the target point (Pure Pursuit)
        # TODO 4: room = free distance ahead, bend = curvature of the corner. Take the lowest of the three limits.
        mid = n // 2
        room = max(0.0, float(free[mid - 10:mid + 11].min() if abs(target) < 0.3 else free[k]) - 0.35)
        bend = abs(np.tan(steer)) / 0.324
        speed = min(self.top, 0.8 + float(np.sqrt(2 * self.brake * room)), float(np.sqrt(self.grip / max(bend, 0.05))))

        out = AckermannDriveStamped()
        out.header.stamp = self.get_clock().now().to_msg()
        out.drive.speed, out.drive.steering_angle = speed, steer
        self.pub.publish(out)
        self.get_logger().debug(f'room {room:.1f} m, target {np.degrees(target):+.0f} deg, speed {speed:.1f} m/s')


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
