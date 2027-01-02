"""ZERO Race skeleton node.

What this node does, 40 times per second:

    /scan  --->  look  --->  avoid  --->  choose  --->  steer, speed  --->  /drive
    (LiDAR)      (done)      (TODO 1)     (TODO 2)      (TODO 3, 4)         (car)

Units and signs used everywhere in this file:
    distance  m       speed  m/s       angle  rad (use np.radians / np.degrees to convert)
    angle 0 is straight ahead, + is to the left, - is to the right
"""
import numpy as np
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


WHEELBASE = 0.324  # m, distance between front and rear axles
MAX_STEER = 0.33   # rad (~19 deg)
MAX_SPEED = 6.0    # m/s


class DriveNode(Node):

    def __init__(self):
        super().__init__('drive_node')

        # Parameters aligned with fast_node / race.yaml defaults.
        self.max_speed = float(self.declare_parameter('max_speed', 4.0).value)
        self.min_speed = float(self.declare_parameter('min_speed', 1.0).value)
        self.margin = float(self.declare_parameter('margin', 0.24).value)
        self.brake = float(self.declare_parameter('brake', 1.8).value)
        self.grip = float(self.declare_parameter('grip', 4.2).value)
        self.steer_gain = float(self.declare_parameter('steer_gain', 0.7).value)

        # Output: we publish speed and steering angle to /drive.
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        # Input: every time a new LiDAR scan arrives, ROS 2 calls self.on_scan(scan).
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    # ------------------------------------------------------------------ look (done)
    def look(self, scan):
        """Keep only the front half of the scan, one value per degree. Already complete."""
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        front = np.abs(angle) <= np.pi / 2
        return angle[front][::4], np.array(scan.ranges, dtype=float)[front][::4]

    # ------------------------------------------------------------------ TODO 1
    def avoid(self, angle, dist):
        """Make every obstacle look wider by margin so the car sides do not clip."""
        free = np.array(dist, dtype=float).copy()
        n = len(free)
        margin = max(0.0, float(self.margin))

        for i in range(n):
            d = free[i]
            if not np.isfinite(d) or d <= 1e-3:
                continue
            ratio = min(1.0, margin / d)
            w = np.arcsin(ratio)
            k = int(np.degrees(w))
            left = max(0, i - k)
            right = min(n, i + k + 1)
            free[left:right] = np.minimum(free[left:right], d)

        return free

    # ------------------------------------------------------------------ TODO 2
    def choose(self, angle, free):
        """Choose the middle of the longest open gap after clipping distances to 3 m."""
        clipped = np.clip(np.nan_to_num(free, nan=0.0, posinf=3.0, neginf=0.0), 0.0, 3.0)
        max_dist = float(np.max(clipped))
        if max_dist <= 1e-3:
            return 0.0

        open_mask = clipped >= (0.9 * max_dist)

        best_start = 0
        best_len = 0
        cur_start = 0
        cur_len = 0
        for i, is_open in enumerate(open_mask):
            if is_open:
                if cur_len == 0:
                    cur_start = i
                cur_len += 1
                if cur_len > best_len:
                    best_len = cur_len
                    best_start = cur_start
            else:
                cur_len = 0

        if best_len == 0:
            mid_idx = int(np.argmax(clipped))
        else:
            mid_idx = best_start + best_len // 2

        return float(angle[mid_idx])

    # ------------------------------------------------------------------ TODO 3
    def steer(self, target):
        """Turn target direction (rad) into steering angle (rad)."""
        steer_angle = float(self.steer_gain) * float(target)
        return float(np.clip(steer_angle, -MAX_STEER, MAX_STEER))

    # ------------------------------------------------------------------ TODO 4
    def speed(self, target, free):
        """Choose speed using corner threshold, braking distance, and lateral grip limits."""
        n = len(free)
        front_slice = free[max(0, n // 2 - 10):min(n, n // 2 + 11)]
        front_dist = float(np.min(front_slice)) if len(front_slice) > 0 else 0.0
        front_dist = max(0.0, float(np.nan_to_num(front_dist, nan=0.0, posinf=10.0)))

        # Base target speed from turn angle
        if abs(target) > np.radians(10.0):
            v = self.min_speed
        else:
            v = self.max_speed

        # Braking distance limit: v <= sqrt(2 * brake * d)
        if self.brake > 0.0:
            v_brake = float(np.sqrt(max(0.0, 2.0 * self.brake * front_dist)))
            v = min(v, v_brake)

        # Lateral grip limit: v <= sqrt(grip * L / |tan(delta)|)
        delta = self.steer(target)
        tan_delta = abs(float(np.tan(delta)))
        if tan_delta > 1e-3 and self.grip > 0.0:
            v_grip = float(np.sqrt(max(0.0, self.grip * WHEELBASE / tan_delta)))
            v = min(v, v_grip)

        return float(np.clip(v, 0.0, MAX_SPEED))

    # ------------------------------------------------------------------ main loop (done)
    def on_scan(self, scan):
        """Runs once per LiDAR scan (every 0.025 s). Already complete."""
        angle, dist = self.look(scan)
        free = self.avoid(angle, dist)
        target = self.choose(angle, free)

        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.steering_angle = float(self.steer(target))
        msg.drive.speed = float(self.speed(target, free))
        self.pub.publish(msg)

        self.get_logger().debug(
            f'target {np.degrees(target):+.0f} deg, '
            f'front {free[len(free) // 2]:.1f} m, '
            f'speed {msg.drive.speed:.1f} m/s'
        )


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
