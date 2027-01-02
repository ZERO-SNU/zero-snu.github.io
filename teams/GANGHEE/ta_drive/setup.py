from glob import glob
from setuptools import setup

setup(
    name='ta_drive',
    version='0.1.0',
    packages=['ta_drive'],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/ta_drive']),
        ('share/ta_drive', ['package.xml']),
        ('share/ta_drive/launch', glob('launch/*')),
        ('share/ta_drive/config', glob('config/*')),
    ],
    install_requires=['setuptools'],
    entry_points={'console_scripts': [
        # name = package.file:function. Add a line here if you write a second node.
        'ta_node = ta_drive.ta_node:main',
    ]},
)
