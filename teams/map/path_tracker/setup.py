from setuptools import setup

setup(
    name='path_tracker',
    version='0.1.0',
    packages=['path_tracker'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/path_tracker']),
        ('share/path_tracker', ['package.xml']),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        'tracker_node = path_tracker.tracker_node:main',
    ]},
)
