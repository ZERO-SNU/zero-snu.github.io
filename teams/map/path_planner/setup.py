from glob import glob
from setuptools import setup

setup(
    name='path_planner',
    version='0.1.0',
    packages=['path_planner'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/path_planner']),
        ('share/path_planner', ['package.xml']),
        ('share/path_planner/launch', glob('launch/*')),
        ('share/path_planner/config', glob('config/*')),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        'planner_node = path_planner.planner_node:main',
    ]},
)
