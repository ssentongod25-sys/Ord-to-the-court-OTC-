using System;
using UnityEngine;

namespace VolleyWorldPro.InputSystem
{
    public enum AssistLevel
    {
        Assisted,
        SemiAssisted,
        ManualPro
    }

    public enum TouchButtonScale
    {
        Compact,
        Normal,
        Large
    }

    [Serializable]
    public struct PcKeyBindings
    {
        public KeyCode PassFloatKey;
        public KeyCode SetTopspinKey;
        public KeyCode SpikeStrikeKey;
        public KeyCode JumpBlockKey;
        public KeyCode SprintDiveKey;
        public KeyCode SwitchAthleteKey;

        public static PcKeyBindings CreateDefault() => new PcKeyBindings
        {
            PassFloatKey = KeyCode.J,
            SetTopspinKey = KeyCode.K,
            SpikeStrikeKey = KeyCode.L,
            JumpBlockKey = KeyCode.Space,
            SprintDiveKey = KeyCode.LeftShift,
            SwitchAthleteKey = KeyCode.Q
        };
    }

    public struct CrossPlatformInputFrame
    {
        public Vector2 MoveAxis;          // Continuous [-1..1] movement & aim vector
        public Vector2 SpikeSwipeAim;     // Directional swipe-to-aim override on mobile spike
        public bool HasSwipeAim;
        public bool PassPressed;
        public bool SetPressed;
        public bool SpikePressed;
        public bool JumpBlockPressed;
        public bool SprintHeld;
        public bool SwitchPressed;
    }

    /// <summary>
    /// Unified PC (Keyboard/Mouse + Gamepad) & Mobile Touch Input Controller for Unity 6 LTS.
    /// Supports runtime PC key remapping, Assisted/Semi/Manual positioning help, continuous
    /// analog virtual joystick, directional swipe-to-aim on Spike, Left-Handed mobile layout,
    /// Compact/Normal/Large touch button scaling, and subtle mobile haptic feedback.
    /// </summary>
    public sealed class VolleyCrossPlatformInput : MonoBehaviour
    {
        [Header("Ergonomics & Assist")]
        public AssistLevel CurrentAssistLevel = AssistLevel.SemiAssisted;
        public bool LeftHandedMobileLayout = false;
        public TouchButtonScale ButtonScale = TouchButtonScale.Normal;
        public bool EnableHaptics = true;

        [Header("Remappable PC Keybindings")]
        public PcKeyBindings Bindings = PcKeyBindings.CreateDefault();

        [Header("Mobile Virtual Joystick Config")]
        [SerializeField] private float joystickRadiusPx = 56f;
        [SerializeField] private float spikeSwipeThresholdPx = 18f;

        private int _joystickFingerId = -1;
        private Vector2 _joystickOriginPx;
        private Vector2 _joystickCurrentAxis;

        private int _spikeFingerId = -1;
        private Vector2 _spikeTouchStartPx;
        private Vector2 _pendingSpikeSwipe;
        private bool _hasPendingSpikeSwipe;
        private bool _touchSpikeTriggered;
        private bool _touchPassTriggered;
        private bool _touchSetTriggered;
        private bool _touchJumpTriggered;

        public float GetTouchScaleMultiplier() => ButtonScale switch
        {
            TouchButtonScale.Compact => 0.86f,
            TouchButtonScale.Large => 1.18f,
            _ => 1.0f
        };

        public float GetPositioningAssistWeight() => CurrentAssistLevel switch
        {
            AssistLevel.Assisted => 0.58f,
            AssistLevel.SemiAssisted => 0.26f,
            AssistLevel.ManualPro => 0.0f,
            _ => 0.26f
        };

        public CrossPlatformInputFrame SampleFrame()
        {
            ProcessMobileTouchGestures();

            // Combine Keyboard WASD + Gamepad Left Stick + Mobile Analog Virtual Joystick
            float kbX = (Input.GetKey(KeyCode.D) ? 1f : 0f) - (Input.GetKey(KeyCode.A) ? 1f : 0f);
            float kbY = (Input.GetKey(KeyCode.W) ? 1f : 0f) - (Input.GetKey(KeyCode.S) ? 1f : 0f);

            Vector2 stick = new Vector2(Input.GetAxisRaw("Horizontal"), Input.GetAxisRaw("Vertical"));
            Vector2 combined = _joystickFingerId != -1
                ? _joystickCurrentAxis
                : Vector2.ClampMagnitude(new Vector2(kbX, kbY) + stick, 1f);

            var frame = new CrossPlatformInputFrame
            {
                MoveAxis = combined,
                SpikeSwipeAim = _pendingSpikeSwipe,
                HasSwipeAim = _hasPendingSpikeSwipe,
                PassPressed = Input.GetKeyDown(Bindings.PassFloatKey) || Input.GetKeyDown(KeyCode.JoystickButton0) || _touchPassTriggered,
                SetPressed = Input.GetKeyDown(Bindings.SetTopspinKey) || Input.GetKeyDown(KeyCode.JoystickButton1) || _touchSetTriggered,
                SpikePressed = Input.GetKeyDown(Bindings.SpikeStrikeKey) || Input.GetKeyDown(KeyCode.JoystickButton2) || _touchSpikeTriggered,
                JumpBlockPressed = Input.GetKeyDown(Bindings.JumpBlockKey) || Input.GetKeyDown(KeyCode.JoystickButton3) || _touchJumpTriggered,
                SprintHeld = Input.GetKey(Bindings.SprintDiveKey) || Input.GetKey(KeyCode.JoystickButton5),
                SwitchPressed = Input.GetKeyDown(Bindings.SwitchAthleteKey) || Input.GetKeyDown(KeyCode.JoystickButton4)
            };

            // Reset single-frame touch edges
            _touchPassTriggered = false;
            _touchSetTriggered = false;
            _touchSpikeTriggered = false;
            _touchJumpTriggered = false;
            _hasPendingSpikeSwipe = false;

            return frame;
        }

        public void TriggerTouchPass()
        {
            _touchPassTriggered = true;
            TriggerLightHaptic();
        }

        public void TriggerTouchSet()
        {
            _touchSetTriggered = true;
            TriggerLightHaptic();
        }

        public void TriggerTouchJumpBlock()
        {
            _touchJumpTriggered = true;
            TriggerLightHaptic();
        }

        public void OnSpikeButtonPointerDown(int pointerId, Vector2 screenPos)
        {
            _spikeFingerId = pointerId;
            _spikeTouchStartPx = screenPos;
        }

        public void OnSpikeButtonPointerUp(int pointerId, Vector2 screenPos)
        {
            if (_spikeFingerId != pointerId) return;
            Vector2 delta = screenPos - _spikeTouchStartPx;
            if (delta.magnitude >= spikeSwipeThresholdPx)
            {
                _pendingSpikeSwipe = Vector2.ClampMagnitude(delta / (joystickRadiusPx * 1.15f), 1f);
                _hasPendingSpikeSwipe = true;
            }
            _touchSpikeTriggered = true;
            _spikeFingerId = -1;
            TriggerMediumHaptic();
        }

        private void ProcessMobileTouchGestures()
        {
            if (Input.touchCount == 0)
            {
                _joystickFingerId = -1;
                _joystickCurrentAxis = Vector2.zero;
                return;
            }

            float halfScreen = Screen.width * 0.5f;
            for (int i = 0; i < Input.touchCount; i++)
            {
                Touch touch = Input.GetTouch(i);
                bool isJoystickHalf = LeftHandedMobileLayout
                    ? touch.position.x > halfScreen
                    : touch.position.x <= halfScreen;

                if (touch.phase == TouchPhase.Began && _joystickFingerId == -1 && isJoystickHalf)
                {
                    _joystickFingerId = touch.fingerId;
                    _joystickOriginPx = touch.position;
                    _joystickCurrentAxis = Vector2.zero;
                }
                else if (touch.fingerId == _joystickFingerId)
                {
                    if (touch.phase == TouchPhase.Moved || touch.phase == TouchPhase.Stationary)
                    {
                        Vector2 delta = touch.position - _joystickOriginPx;
                        _joystickCurrentAxis = Vector2.ClampMagnitude(delta / Mathf.Max(24f, joystickRadiusPx), 1f);
                    }
                    else if (touch.phase == TouchPhase.Ended || touch.phase == TouchPhase.Canceled)
                    {
                        _joystickFingerId = -1;
                        _joystickCurrentAxis = Vector2.zero;
                    }
                }
            }
        }

        public void TriggerLightHaptic()
        {
            if (!EnableHaptics) return;
#if UNITY_ANDROID || UNITY_IOS
            Handheld.Vibrate();
#endif
        }

        public void TriggerMediumHaptic()
        {
            if (!EnableHaptics) return;
#if UNITY_ANDROID || UNITY_IOS
            Handheld.Vibrate();
#endif
        }
    }
}
