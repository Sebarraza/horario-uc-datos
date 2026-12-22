// Estas funciones asumen que el string se usa en mayusculas

export function strToNumArr(str) {
  // "ABC..." -> [1, 2, 3, ...]
  const numArr = [];
  for (let char of str) {
    numArr.push(parseInt(char, 36) - 9);
  }
  return numArr
}

export function numArrToStr(numArr) {
  // [1, 2, 3, ...] -> "ABC..."
  let str = '';
  for (let num of numArr) {
    const temp = num+9;
    str += temp.toString(36);
  }
  return str.toUpperCase()
}

export function nextSuffix(str) {
  const numArr = strToNumArr(str);
  if (numArr.length === 0) return 'A';

  for (let i = numArr.length - 1; i >= 0; i--) {
    if (numArr[i] < 26) {
      numArr[i]++;
      return numArrToStr(numArr);
    }
    numArr[i] = 1;
  }

  numArr.unshift(1);
  return numArrToStr(numArr);
}
