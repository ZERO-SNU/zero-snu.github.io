from glob import glob
from setuptools import setup

setup(
    name='my_drive',
    version='0.1.0',
    packages=['my_drive'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/my_drive']),
        ('share/my_drive', ['package.xml']),
        ('share/my_drive/launch', glob('launch/*')),
        ('share/my_drive/config', glob('config/*')),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        # name = package.file:function. Add a line here if you write a second node.
        'drive_node = my_drive.drive_node:main',
    ]},
)
