import sys
import numpy as np
import pandas as pd
import requests
from bs4 import BeautifulSoup

# 1. 인사출력 (기존 hello.py 로직)
if len(sys.argv) < 2:
    print("사용법: python3 hello.py [이름]")
    sys.exit(1)

name = sys.argv[1]
print(f"안녕하세요, {name}님! 파이썬 샌드박스에서 인사드립니다.")

# 2. 웜풀 테스트 로직
#print("\n--- Python 웜풀(Warm Pool) 테스트 ---")
# arr = np.array([1, 2, 3, 4, 5])
# print(f"Numpy Array * 2: {arr * 2}")

# s = pd.Series([10, 20, 30])
# print(f"Pandas Series 합계: {s.sum()}")

# print(f"Requests 모듈 로드 성공: {requests.__version__}")
# print(f"BeautifulSoup 모듈 로드 성공: {BeautifulSoup.__name__}")
