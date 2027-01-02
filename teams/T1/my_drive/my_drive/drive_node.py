"""ZERO Race skeleton node.

What this node does, 40 times per second:

    /scan  --->  look  --->  avoid  --->  choose  --->  steer, speed  --->  /drive
    (LiDAR)      (done)      (TODO 1)     (TODO 2)      (TODO 3, 4)         (car)

Fill in TODO 1 to TODO 4. Until then the car only drives straight and hits the first wall.
Suggested order: TODO 3, TODO 2, TODO 1, TODO 4. Upload and watch the car after each one.

Units and signs used everywhere in this file:
    distance  m       speed  m/s       angle  rad (use np.radians / np.degrees to convert)
    angle 0 is straight ahead, + is to the left, - is to the right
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

    # ------------------------------------------------------------------ look (done)
    def look(self, scan):
        """Keep only the front half of the scan, one value per degree. Already complete.

        The raw scan has 1081 distances over 270 degrees. Here we keep -90 to +90 degrees.

        Returns two arrays of the same length (181), ordered from right to left:
            angle[i]  direction of the i-th beam (rad)
            dist[i]   distance to the first thing that beam hits (m, at most 10)
        """
        angle = scan.angle_min + scan.angle_increment * np.arange(len(scan.ranges))
        front = np.abs(angle) <= np.pi / 2
        return angle[front][::4], np.array(scan.ranges)[front][::4]

    # ------------------------------------------------------------------ TODO 1
    def avoid(self, angle, dist):
        """TODO 1. Make every obstacle look wider, so the sides of the car do not hit it.

        Why: the LiDAR is a single point, but the car is 0.31 m wide. A gap that looks
             open to the LiDAR can still be too narrow for the car.

        Input:   angle, dist from look()
        Return:  free, same length as dist. free[i] = how far the car can go in direction i.

        Steps:
            1. Go through every beam i.
            2. An object at distance dist[i] blocks w = arcsin(margin / dist[i]) on each side.
               Keep margin / dist[i] at 1 or below, or arcsin returns nan.
            3. One index is one degree, so w covers n = int(np.degrees(w)) beams on each side.
            4. In free[i - n : i + n + 1], no value may be larger than dist[i].
               np.minimum(a, b) does this for a whole slice at once.
               The start of a slice must not be negative: use max(0, i - n).

        Example: margin 0.3 m, object at 1.0 m -> w = 17 degrees -> 17 beams on each side.
        """
        free = dist.copy()
        for i, d in enumerate(dist):
            # The ratio is capped at 1 (object closer than margin -> blocks 90 degrees).
            # max(d, 1e-3) avoids a division by zero.
            w = np.arcsin(min(1.0, self.margin / max(d, 1e-3)))
            n = int(np.degrees(w))
            lo, hi = max(0, i - n), i + n + 1
            # Always compare with the original dist, never with free, or the blocking would spread.
            free[lo:hi] = np.minimum(free[lo:hi], d)
        return free

    # ------------------------------------------------------------------ TODO 2
    def choose(self, angle, free):
        """TODO 2. Choose the direction to drive in.

        Input:   angle, free from avoid()
        Return:  target direction (rad). 0 is straight, + is left.

        Steps:
            1. Treat everything farther than 3 m as 3 m (np.minimum). This keeps the target steady.
            2. A beam is "open" if it is longer than 90 % of the longest beam.
            3. Find the longest run of open beams next to each other.
            4. Return the angle in the middle of that run.

        Example: beams 60 to 100 are open -> middle index 80 -> angle[80] = -10 degrees (right).
        """
        near = np.minimum(free, 3.0)
        is_open = near > 0.9 * near.max()

        best_start, best_len = 0, 0
        start = None                       # first index of the run we are in, None if not in a run
        for i, o in enumerate(is_open):
            if not o:
                start = None
                continue
            if start is None:
                start = i
            if i - start + 1 > best_len:
                best_start, best_len = start, i - start + 1

        if best_len == 0:                  # nothing is open: keep going straight
            return 0.0
        return angle[best_start + (best_len - 1) // 2]

    # ------------------------------------------------------------------ TODO 3
    def steer(self, target):
        """TODO 3. Turn the target direction into a steering angle.

        Input:   target direction (rad) from choose()
        Return:  steering angle (rad). + is left. The simulator limits it to +-0.33 (19 degrees).

        Start with:  steer_gain * target
        If the car swings left and right, lower steer_gain. If it turns too late, raise it.
        Next step:   Pure Pursuit (see the Guide).
        """
        return self.steer_gain * target

    # ------------------------------------------------------------------ TODO 4
    def speed(self, target, free):
        """TODO 4. Choose the speed.

        Input:   target from choose(), free from avoid()
        Return:  speed (m/s). The simulator limits it to 0 to 6. There is no reverse.

        Start with:  min_speed when |target| is large (for example over 10 degrees), else max_speed.
        Next step:   slow down early when the road ahead is short. The car brakes at about 2 m/s^2,
                     so it can stop within d meters only if speed < sqrt(2 * 2 * d).
        """
        v = self.min_speed if abs(target) > np.radians(10) else self.max_speed

        # Never faster than what we can still brake from within the free distance straight ahead.
        front = free[len(free) // 2]
        v = min(v, np.sqrt(2 * 2.0 * front))

        # Do not go below min_speed: there is no reverse, so a stopped car would stay stuck.
        return max(v, self.min_speed)

    # ------------------------------------------------------------------ main loop (done)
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

        # Printed in the black box on the Drive page. Add your own values here to debug.
        self.get_logger().debug(f'target {np.degrees(target):+.0f} deg, front {free[len(free) // 2]:.1f} m, speed {msg.drive.speed:.1f} m/s')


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
