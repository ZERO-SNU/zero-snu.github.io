"""쉬운 코드: 가장 넓게 열린 쪽으로 간다. 아래 숫자 3개만 바꿔도 기록이 달라진다."""
import numpy as np

MAX_SPEED = 2.5      # 직선에서의 속도 (m/s)
CORNER_SPEED = 1.6   # 핸들을 꺾을 때의 속도 (m/s)
LOOK = 2.5           # 이 거리보다 멀면 모두 '열린 길'로 본다 (m)


def drive(scan, speed):
    """scan: 거리 181개(0번 오른쪽, 90번 정면, 180번 왼쪽, 단위 m). speed: 지금 속도(m/s).
    돌려줄 값: 원하는 속도(m/s), 조향각(rad, 왼쪽이 +, 최대 0.33)"""
    near = np.minimum(scan, LOOK)
    near = np.array([near[max(0, i-9):i+10].min() for i in range(181)])    # 차 폭만큼 장애물을 넓게 본다
    is_open = near > near.max()*.9
    # 이어진 열린 구간 가운데 가장 넓은 것을 고른다
    best, start = (0, 0), None
    for i in range(182):
        if i < 181 and is_open[i]:
            start = i if start is None else start
        elif start is not None:
            best = max(best, (i-start, start)); start = None
    middle = best[1]+best[0]/2
    steering = np.radians(middle-90)*.7
    return (MAX_SPEED if abs(steering) < .12 else CORNER_SPEED), steering
