"""Starts the nodes of this package. Drive and the grader run this file."""
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare


def generate_launch_description():
    config = PathJoinSubstitution([FindPackageShare('my_drive'), 'config', 'race.yaml'])
    log = ['--ros-args', '--log-level', LaunchConfiguration('log_level')]
    return LaunchDescription([
        DeclareLaunchArgument('log_level', default_value='info', description='set to debug to print every step'),
        # One Node(...) line per node. Add a line here if you write a second node.
        Node(package='my_drive', executable='drive_node', parameters=[config], arguments=log, output='screen'),
    ])
