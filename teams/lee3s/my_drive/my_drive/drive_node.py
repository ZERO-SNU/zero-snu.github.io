"""깃
"""

"""Baseline LiDAR gap follower for ZERO Race.

The /scan callback publishes an Ackermann command to /drive.
Distances are in meters, speeds in m/s, and angles in radians.
Positive angles point left.
"""
import numpy as np
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from rclpy.node import Node
from sensor_msgs.msg import LaserScan


class DriveNode(Node):

    def __init__(self):
        super().__init__('drive_node')

        # Parameters. The values come from config/race.yaml, so you can tune the car
        # without touching this file. The second argument is used only if the yaml has no value.
        # To add your own: add one line here and one line in race.yaml.
        self.max_speed = self.declare_parameter('max_speed', 1.5).value    # m/s, on straights
        self.min_speed = self.declare_parameter('min_speed', 1.0).value    # m/s, in corners
        self.margin = self.declare_parameter('margin', 0.3).value          # m, extra width around obstacles
        self.steer_gain = self.declare_parameter('steer_gain', 0.7).value  # how hard to turn toward the target

        # Output: we publish speed and steering angle to /drive.
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        # Input: every time a new LiDAR scan arrives, ROS 2 calls self.on_scan(scan).
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def look(self, scan):
        """Return the front ±90 degrees, sampled at about one degree."""
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        # LaserScan angles are float32 on the wire. Include both endpoint beams.
        front = np.abs(angle) <= np.pi / 2 + 1e-6
        angle = angle[front][::4]
        dist = np.asarray(scan.ranges, dtype=float)[front][::4]
        # Positive infinity is a no-return reading. Invalid readings stay blocked.
        dist = np.nan_to_num(dist, nan=0.0, posinf=scan.range_max, neginf=0.0)
        dist = np.where(dist >= scan.range_min, np.clip(dist, 0.0, scan.range_max), 0.0)
        return angle, dist

    def avoid(self, angle, dist):
        """Reduce adjacent beams to account for the car's width."""
        free = dist.copy()
        if dist.size < 2.0:
            return free

        step = abs(angle[1] - angle[0])
        valid = dist > 0.0
        distances = dist[valid]
        spread = np.arcsin(np.minimum(1.0, self.margin / distances))
        half_width = (spread / step).astype(int)
        for i, width, distance in zip(np.flatnonzero(valid), half_width, distances):
            start = max(0, i - width)
            stop = min(len(dist), i + width + 1)
            free[start:stop] = np.minimum(free[start:stop], distance)
        return free

    def choose(self, angle, free):
        """Aim at the middle of the longest run of open beams."""
        capped = np.minimum(free, 3.0)
        if capped.size == 0 or capped.max() <= 0.0:
            return 0.0

        open_beams = capped > 0.9 * capped.max()
        boundaries = np.flatnonzero(np.diff(np.r_[False, open_beams, False]))
        starts, stops = boundaries[::2], boundaries[1::2]
        lengths = stops - starts
        centers = (starts + stops - 1) // 2
        widest = centers[lengths == lengths.max()]
        # For equal-width gaps, prefer the one closest to straight ahead.
        return float(angle[widest[np.argmin(np.abs(angle[widest]))]])

    def steer(self, target):
        """Apply the baseline proportional steering law and actuator limit."""
        return float(np.clip(self.steer_gain * target, -0.33, 0.33))

    def speed(self, target, front_clearance):
        """Limit the requested speed by the room available to brake."""
        cruise = self.min_speed if abs(target) > np.radians(10.0) else self.max_speed

        brake_decel = 1.8     # m/s², conservative estimate for the simulator
        response_time = 0.15  # s, assumed reaction time before braking
        front_reserve = 0.35  # m, keep this much of the LiDAR range in reserve
        braking_distance = max(0.0, front_clearance - front_reserve)

        # Solve v * response_time + v² / (2 * brake_decel) <= braking_distance.
        delay_term = brake_decel * response_time
        brake_limit = np.sqrt(delay_term**2 + 2.0 * brake_decel * braking_distance) - delay_term
        return float(np.clip(min(cruise, brake_limit), 0.0, 6.0))

    def on_scan(self, scan):
        """Runs once per LiDAR scan (every 0.025 s). Already complete."""
        angle, dist = self.look(scan)
        free = self.avoid(angle, dist)
        target = self.choose(angle, free)

        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.steering_angle = float(self.steer(target))   # must be a Python float, not a numpy one
        msg.drive.speed = float(self.speed(target, free))
        self.pub.publish(msg)

        front = free[np.argmin(np.abs(angle))] if free.size else 0.0
        self.get_logger().debug(
            f'target {np.degrees(target):+.0f} deg, front {front:.1f} m, '
            f'speed {msg.drive.speed:.1f} m/s'
        )


def main(args=None):
    rclpy.init(args=args)
    node = DriveNode()
    try:
        rclpy.spin(node)      # wait for scans and call on_scan until the race ends
    except KeyboardInterrupt:
        pass
    node.destroy_node()
    rclpy.shutdown()


if __name__ == '__main__':
    main()
