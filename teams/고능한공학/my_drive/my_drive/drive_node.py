"""Fast LiDAR gap follower node for ZERO Race (fast_drive.fast_node:main)."""
import numpy as np
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


class FastDriveNode(Node):

    def __init__(self):
        super().__init__('fast_node')

        # Parameters loaded from config/race.yaml (fast_node.ros__parameters).
        self.max_speed = float(self.declare_parameter('max_speed', 4.0).value)
        self.min_speed = float(self.declare_parameter('min_speed', 1.6).value)
        self.margin = float(self.declare_parameter('margin', 0.24).value)
        self.brake = float(self.declare_parameter('brake', 1.8).value)
        self.grip = float(self.declare_parameter('grip', 4.2).value)
        self.steer_gain = float(self.declare_parameter('steer_gain', 0.85).value)
        self.wheelbase = float(self.declare_parameter('wheelbase', 0.324).value)

        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

        self.get_logger().warn(
            f'fast_node ready: max_speed={self.max_speed}, margin={self.margin}, '
            f'brake={self.brake}, grip={self.grip}'
        )

    def look(self, scan):
        """Return the front ±90 degrees, sampled at about one degree."""
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        front = np.abs(angle) <= np.pi / 2 + 1e-6
        angle = angle[front][::4]
        dist = np.asarray(scan.ranges, dtype=float)[front][::4]
        dist = np.nan_to_num(dist, nan=0.0, posinf=scan.range_max, neginf=0.0)
        dist = np.where(dist >= scan.range_min, np.clip(dist, 0.0, scan.range_max), 0.0)
        return angle, dist

    def avoid(self, angle, dist):
        """Reduce adjacent beams to account for the car's width and margin."""
        free = dist.copy()
        if dist.size < 2 or angle.size < 2:
            return free

        step = abs(float(angle[1] - angle[0]))
        if step <= 1e-6:
            return free

        valid = dist > 0.0
        distances = dist[valid]
        spread = np.arcsin(np.minimum(1.0, max(0.0, self.margin) / distances))
        half_width = (spread / step).astype(int)
        for i, width, distance in zip(np.flatnonzero(valid), half_width, distances):
            start = max(0, int(i - width))
            stop = min(len(dist), int(i + width + 1))
            free[start:stop] = np.minimum(free[start:stop], distance)
        return free

    def choose(self, angle, free):
        """Aim at the middle of the longest run of open beams."""
        capped = np.minimum(free, 3.5)
        if capped.size == 0 or float(capped.max()) <= 0.0:
            return 0.0

        open_beams = capped > 0.9 * float(capped.max())
        boundaries = np.flatnonzero(np.diff(np.r_[False, open_beams, False]))
        starts, stops = boundaries[::2], boundaries[1::2]
        lengths = stops - starts
        centers = (starts + stops - 1) // 2
        widest = centers[lengths == lengths.max()]
        return float(angle[widest[np.argmin(np.abs(angle[widest]))]])

    def steer(self, target):
        """Apply proportional steering with actuator limit."""
        return float(np.clip(self.steer_gain * target, -0.33, 0.33))

    def speed(self, target, free):
        """Compute speed with corner threshold, braking distance, and lateral grip limits."""
        if free.size == 0 or float(free.max()) <= 0.0:
            return 0.0

        base = self.min_speed if abs(target) > np.radians(12.0) else self.max_speed

        n = free.size
        corridor = free[max(0, n // 2 - 12):min(n, n // 2 + 13)]
        valid_corridor = corridor[corridor > 0.0]
        front_dist = float(np.min(valid_corridor)) if valid_corridor.size else 0.0

        v = base
        if self.brake > 0.0:
            v_brake = float(np.sqrt(max(0.0, 2.0 * self.brake * front_dist)))
            v = min(v, v_brake)

        delta = self.steer(target)
        tan_delta = abs(float(np.tan(delta)))
        if tan_delta > 1e-3 and self.grip > 0.0:
            v_grip = float(np.sqrt(max(0.0, self.grip * self.wheelbase / tan_delta)))
            v = min(v, v_grip)

        return float(np.clip(v, 0.0, 6.0))

    def on_scan(self, scan):
        """Runs once per LiDAR scan (every 0.025 s)."""
        angle, dist = self.look(scan)
        free = self.avoid(angle, dist)
        target = self.choose(angle, free)
        steer_cmd = float(self.steer(target))
        speed_cmd = float(self.speed(target, free))

        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.steering_angle = steer_cmd
        msg.drive.speed = speed_cmd
        self.pub.publish(msg)


def main(args=None):
    rclpy.init(args=args)
    node = FastDriveNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
