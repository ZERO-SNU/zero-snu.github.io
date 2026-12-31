from glob import glob
from setuptools import setup

setup(
    name='fast_drive',
    version='0.1.0',
    packages=['fast_drive'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/fast_drive']),
        ('share/fast_drive', ['package.xml']),
        ('share/fast_drive/launch', glob('launch/*')),
        ('share/fast_drive/config', glob('config/*')),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        'fast_node = fast_drive.fast_node:main',
    ]},
)
