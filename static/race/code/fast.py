"""빠른 코드: 장애물을 차 폭만큼 부풀리고, 멀리 갈 수 있는 쪽으로 가며, 멈출 수 있는 거리에 맞춰 속도를 정한다."""
import numpy as np

ANGLE = np.radians(np.arange(-90, 91))
MARGIN = .30         # 장애물을 부풀리는 반지름 (m). 차 절반 폭은 0.155
BRAKE = 2.5          # 믿고 쓰는 감속 (m/s^2)
GRIP = 3.2           # 코너에서 쓰는 옆 가속 (m/s^2). 실제 타이어 한계는 약 5
TOP = 4.5            # 최고 속도 (m/s)
last = 0.


def drive(scan, speed):
    global last
    free = scan.copy()
    for i in np.argsort(-scan):                                   # 먼 것부터, 가까운 것이 덮어쓴다
        w = int(np.degrees(np.arcsin(min(1., MARGIN/max(scan[i], MARGIN)))))
        a, b = max(0, i-w), min(181, i+w+1); free[a:b] = np.minimum(free[a:b], scan[i])
    reach = np.minimum(free, 5.)
    score = reach-.5*np.abs(ANGLE)-.4*np.abs(ANGLE-last)          # 멀리 열린 곳, 덜 꺾는 곳, 방금 가던 곳
    good = score > score.max()-.25
    k = int(np.argmax(score)); a = b = k
    while a > 0 and good[a-1]: a -= 1
    while b < 180 and good[b+1]: b += 1
    target = float(ANGLE[a:b+1].mean()); last = target
    ahead = min(2.2, max(.9, .35*speed+.5))
    steering = float(np.arctan(.324*2*np.sin(target)/ahead))      # 목표점을 지나는 원
    room = max(0., float(free[80:101].min() if abs(target) < .3 else free[k])-.35)
    bend = abs(np.tan(steering))/.324
    return min(TOP, .8+np.sqrt(2*BRAKE*room), np.sqrt(GRIP/max(bend, .05))), steering
