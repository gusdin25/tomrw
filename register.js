import os from 'node:os';
import clear from './src/clear.js';
import {
  setPassword,
  tomoroLoginOrRegister,
  tomoroReqOtp,
} from './src/tomoro-service.js';
import crypto from 'crypto';
import { readFileSync, appendFileSync } from 'fs';
import { loggerFailed, loggerInfo, loggerSuccess } from './src/logger.js';
import inquirer from 'inquirer';

// Fungsi untuk menghasilkan string acak
const generateRandomString = () => {
  return crypto
    .randomBytes(Math.ceil(16 / 2))
    .toString('hex')
    .slice(0, 16);
};

const config = JSON.parse(
  readFileSync(new URL('./config.json', import.meta.url))
);

(async () => {
  try {
    clear();
    loggerInfo(`tomoro new account creator`);
    loggerInfo(`Script running at ${os.platform()} ${os.release()}`);
    if (config) {
      loggerInfo(`Found invitationCode ${config.invitationCode}`);
    }

    const deviceCode = generateRandomString();
    loggerInfo(`Using device code ${deviceCode}`);

    // --- Input Nomor Telepon Manual ---
    const { phoneNumInput } = await inquirer.prompt([
      {
        type: 'input',
        message: 'Masukkan nomor telepon (contoh: 81234567890):',
        name: 'phoneNumInput',
      },
    ]);
    const phoneNum = phoneNumInput;

    loggerInfo(`Nomor telepon yang dimasukkan: ${phoneNum}`);
    loggerInfo(`Meminta OTP ke nomor ${phoneNum}.`);

    // Anda perlu memicu permintaan OTP di aplikasi Tomoro secara manual di sini
    await tomoroReqOtp(phoneNum, deviceCode);

    // --- Input OTP Manual ---
    const { otpInput } = await inquirer.prompt([
      {
        type: 'input',
        message: 'Masukkan kode OTP yang Anda terima:',
        name: 'otpInput',
      },
    ]);
    const code = otpInput;
    loggerSuccess(`Kode OTP berhasil dimasukkan: ${code}`);

    loggerInfo(`Trying to login or register...`);
    const verfyingCode = await tomoroLoginOrRegister(
      phoneNum,
      code,
      deviceCode
    );
    loggerSuccess('Success loginOrRegister');
    loggerInfo(`accountCode : ${verfyingCode.data.accountCode}`);
    loggerInfo(`isNewUser : ${verfyingCode.data.isNewUser}`);
    let token = verfyingCode.data.token;
    let email = null;

    loggerInfo(`Trying to set a PIN...`);
    const { pinInput } = await inquirer.prompt([
      {
        type: 'input',
        message: 'Insert your PIN (e.g., 000000)',
        name: 'pinInput',
      },
    ]);
    const md5pass = crypto.createHash('md5').update(pinInput).digest('hex');
    loggerInfo(`Using PIN ${pinInput} with MD5 hash ${md5pass}`);
    await setPassword(deviceCode, token, md5pass);
    loggerSuccess('Success set PIN');

    const resData = email
      ? `${phoneNum} ${pinInput} ${email} ${Math.floor(Date.now() / 1000)}\n`
      : `${phoneNum} ${pinInput} ${Math.floor(Date.now() / 1000)}\n`;
    appendFileSync(`result.txt`, resData);
    loggerSuccess(`Result saved.`);
    
  } catch (error) {
    console.error('An error occurred:', error.message);
    if (error.response && error.response.data) {
      console.error('API Response Data:', error.response.data);
    }
  }
})();