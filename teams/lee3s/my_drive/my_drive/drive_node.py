"""ZERO Race driver adapted from the organizer's MIT-licensed fast example.

Uses LiDAR to choose an open direction and odometry speed to set the
Pure Pursuit lookahead. The static map supplies a separate approach-speed
limit before the LiDAR target turns. The race launch file supplies race.yaml.
"""
import numpy as np
import rclpy
from ackermann_msgs.msg import AckermannDriveStamped
from nav_msgs.msg import OccupancyGrid, Odometry
from rclpy.node import Node
from rclpy.qos import DurabilityPolicy, QoSProfile
from scipy.ndimage import distance_transform_edt
from sensor_msgs.msg import LaserScan


WHEELBASE = 0.324
STEERING_LIMIT = 0.33
TURN_SLOWDOWN_START = 0.3  # rad, begin lowering the target speed
TIGHT_TURN_TARGET = 0.55   # rad, reach the configured tight-turn speed
PREVIEW_HALF_WIDTH = 0.23  # m, car half-width plus clearance and map error
TURN_LEAD = 0.60           # m, target the tight-turn speed before the wall corridor ends
BRAKE_DELAY = 0.15         # s, assumed response time before deceleration
PREVIEW_STEP = 0.10       # m, step along the current heading


class DriveNode(Node):
    
    def __init__(self):
        super().__init__('drive_node')
        self.max_speed = self.declare_parameter('max_speed', 3.0).value
        self.min_speed = self.declare_parameter('min_speed', 1.3).value
        self.margin = self.declare_parameter('margin', 0.24).value
        self.brake = self.declare_parameter('brake', 1.8).value
        self.grip = self.declare_parameter('grip', 4.2).value

        self.last_target = 0.0
        self.current_speed = 0.0
        self.pose = None
        self.wall_clearance = None
        self.map_origin = None

        # Cover the stopping distance at any supported top speed and brake setting.
        top_speed = float(np.clip(self.max_speed, 0.0, 6.0))
        decel = max(self.brake, 0.1)
        horizon = TURN_LEAD + BRAKE_DELAY * top_speed + top_speed**2 / (2.0 * decel)
        self.preview_distances = np.arange(PREVIEW_STEP, horizon + PREVIEW_STEP, PREVIEW_STEP)
        self.pub = self.create_publisher(AckermannDriveStamped, '/drive', 1)
        self.create_subscription(Odometry, '/car_state/odom', self.on_odom, 1)
        map_qos = QoSProfile(depth=1, durability=DurabilityPolicy.TRANSIENT_LOCAL)
        self.create_subscription(OccupancyGrid, '/map', self.on_map, map_qos)
        self.create_subscription(LaserScan, '/scan', self.on_scan, 1)

    def on_map(self, grid):
        info = grid.info
        if info.resolution <= 0.0 or info.width == 0 or info.height == 0:
            return

        free = np.asarray(grid.data).reshape(info.height, info.width) == 0
        # Compute this once per map update so each scan only needs a small lookup.
        padded = np.pad(free, 1, constant_values=False)
        self.wall_clearance = distance_transform_edt(padded)[1:-1, 1:-1] * info.resolution

        p = info.origin.position
        q = info.origin.orientation
        yaw = np.arctan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y**2 + q.z**2))
        self.map_origin = (p.x, p.y, yaw, info.resolution)

    def on_odom(self, odom):
        speed = odom.twist.twist.linear.x
        if np.isfinite(speed):
            self.current_speed = max(0.0, speed)

        p = odom.pose.pose.position
        q = odom.pose.pose.orientation
        yaw = np.arctan2(2.0 * (q.w * q.z + q.x * q.y), 1.0 - 2.0 * (q.y**2 + q.z**2))
        if np.isfinite((p.x, p.y, yaw)).all():
            self.pose = (p.x, p.y, yaw)

    def preview_speed(self):
        """Limit speed if continuing straight would run out of room on the map."""
        if self.pose is None or self.wall_clearance is None:
            return self.max_speed

        x, y, yaw = self.pose
        ox, oy, origin_yaw, resolution = self.map_origin
        c, s = np.cos(origin_yaw), np.sin(origin_yaw)
        local_x = c * (x - ox) + s * (y - oy)
        local_y = -s * (x - ox) + c * (y - oy)
        heading = yaw - origin_yaw

        distances = self.preview_distances
        ix = np.floor((local_x + distances * np.cos(heading)) / resolution).astype(int)
        iy = np.floor((local_y + distances * np.sin(heading)) / resolution).astype(int)
        height, width = self.wall_clearance.shape
        inside = (0 <= ix) & (ix < width) & (0 <= iy) & (iy < height)

        clear = np.zeros(distances.size, dtype=bool)
        clear[inside] = self.wall_clearance[iy[inside], ix[inside]] >= PREVIEW_HALF_WIDTH
        blocked = np.flatnonzero(~clear)
        if blocked.size == 0:
            return self.max_speed

        tight_speed = float(np.clip(self.min_speed, 0.0, max(0.0, self.max_speed)))
        room = max(0.0, distances[blocked[0]] - TURN_LEAD)
        decel = max(self.brake, 0.1)
        delay_term = decel * BRAKE_DELAY
        # v * delay + (v² - tight_speed²) / (2 * decel) <= room.
        limit = np.sqrt(delay_term**2 + tight_speed**2 + 2.0 * decel * room) - delay_term
        return float(np.clip(limit, tight_speed, max(0.0, self.max_speed)))
    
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
        if dist.size < 2:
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
        """Average the near-best beams in the gap containing the best beam."""
        scores = (
            np.minimum(free, 5.0)
            - 0.5 * np.abs(angle)
            - 0.4 * np.abs(angle - self.last_target)
        )
        scores[free <= 0.0] = -np.inf
        best = int(np.argmax(scores))
        near_best = scores > scores[best] - 0.25

        start = stop = best
        while start > 0 and near_best[start - 1]:
            start -= 1
        while stop + 1 < angle.size and near_best[stop + 1]:
            stop += 1

        self.last_target = float(angle[start:stop + 1].mean())
        return self.last_target, best

    def steer(self, target):
        """Return the requested Pure Pursuit angle before actuator clipping."""
        lookahead = np.clip(0.5 + 0.35 * self.current_speed, 0.9, 2.2)
        return float(np.arctan(2.0 * WHEELBASE * np.sin(target) / lookahead))

    def speed(self, angle, free, target, best, steering):
        """Limit speed for tight turns as well as by clearance and grip."""
        turn_angle = abs(target)
        if turn_angle < TURN_SLOWDOWN_START:
            center = int(np.argmin(np.abs(angle)))
            clearance = free[max(0, center - 10):center + 11].min()
        else:
            clearance = free[best]

        room = max(0.0, float(clearance) - 0.35)
        curvature = abs(np.tan(steering)) / WHEELBASE
        # The example keeps a 0.8 m/s offset in its clearance-based speed bound.
        clearance_limit = 0.8 + np.sqrt(2.0 * self.brake * room)
        corner_limit = np.sqrt(self.grip / max(curvature, 0.05))
        # Lower the cruise target as the selected LiDAR direction turns away
        # from straight ahead. Clearance and grip can reduce it further.
        turn_speed = np.interp(
            turn_angle,
            (TURN_SLOWDOWN_START, TIGHT_TURN_TARGET),
            (self.max_speed, min(self.min_speed, self.max_speed)),
        )
        return float(np.clip(min(turn_speed, clearance_limit, corner_limit), 0.0, 6.0))

    def on_scan(self, scan):
        angle, dist = self.look(scan)
        free = self.avoid(angle, dist)
        target, steering, speed = 0.0, 0.0, 0.0
        if (free > 0.0).any():
            target, best = self.choose(angle, free)
            steering = self.steer(target)
            speed = min(self.speed(angle, free, target, best, steering), self.preview_speed())

        msg = AckermannDriveStamped()
        msg.header.stamp = self.get_clock().now().to_msg()
        msg.drive.steering_angle = float(np.clip(steering, -STEERING_LIMIT, STEERING_LIMIT))
        msg.drive.speed = speed
        self.pub.publish(msg)
        self.get_logger().debug(
            f'target {np.degrees(target):+.1f} deg, measured {self.current_speed:.2f} m/s, '
            f'command {speed:.2f} m/s'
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