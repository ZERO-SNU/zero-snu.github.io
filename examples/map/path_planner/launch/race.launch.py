from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare


def generate_launch_description():
    config = PathJoinSubstitution([FindPackageShare('path_planner'), 'config', 'race.yaml'])
    log = ['--ros-args', '--log-level', LaunchConfiguration('log_level')]
    return LaunchDescription([
        DeclareLaunchArgument('log_level', default_value='info', description='set to debug to print every step'),
        Node(package='path_planner', executable='planner_node', parameters=[config], arguments=log, output='screen'),
        Node(package='path_tracker', executable='tracker_node', parameters=[config], arguments=log, output='screen'),
    ])
