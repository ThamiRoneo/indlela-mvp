const React = require('react');
const { View } = require('react-native');

const Animated = {
  View: (props) => React.createElement(View, props, props.children),
  Text: (props) => React.createElement('span', props, props.children),
  createAnimatedComponent: (c) => c,
};

const useSharedValue = (v) => ({ value: v });
const useAnimatedStyle = (fn) => (typeof fn === 'function' ? fn() : {});
const withTiming = (v) => v;
const withRepeat = (v) => v;
const Easing = { linear: (v) => v, inOut: () => (v) => v, ease: (v) => v };

const makeAnim = () => {
  const a = {};
  a.duration = () => a;
  a.delay = () => a;
  a.springify = () => a;
  return a;
};

const FadeIn = makeAnim();
const FadeInDown = makeAnim();

module.exports = {
  __esModule: true,
  default: Animated,
  ...Animated,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  Easing,
  FadeIn,
  FadeInDown,
};
