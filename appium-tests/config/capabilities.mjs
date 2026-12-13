export const ANDROID_CAPS = {
  platformName: 'Android',
  'appium:automationName': 'UiAutomator2',
  'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
  'appium:appPackage': 'com.nestmind.app',
  'appium:appActivity': '.MainActivity',
  'appium:app': process.env.ANDROID_APP_PATH || undefined,
  'appium:noReset': false,
  'appium:autoGrantPermissions': true,
  'appium:newCommandTimeout': 180,
};

export const IOS_CAPS = {
  platformName: 'iOS',
  'appium:automationName': 'XCUITest',
  'appium:deviceName': process.env.IOS_DEVICE_NAME || 'iPhone 16',
  'appium:platformVersion': process.env.IOS_PLATFORM_VERSION || '18.0',
  'appium:bundleId': 'com.nestmind.app',
  'appium:app': process.env.IOS_APP_PATH || undefined,
  'appium:noReset': false,
  'appium:newCommandTimeout': 180,
};

export const APPIUM_SERVER = {
  protocol: 'http',
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: '/',
};
