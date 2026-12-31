from glob import glob
from setuptools import setup

setup(
    name='easy_drive',
    version='0.1.0',
    packages=['easy_drive'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/easy_drive']),
        ('share/easy_drive', ['package.xml']),
        ('share/easy_drive/launch', glob('launch/*')),
        ('share/easy_drive/config', glob('config/*')),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        'gap_node = easy_drive.gap_node:main',
    ]},
)
