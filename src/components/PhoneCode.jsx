export default function PhoneCode({ phone }) {
  const { otp, setOtp, timer, resetPhone, submitPhone, busy } = phone;
  return (
    <>
      {/* OTP */}
      <label className="font-semibold text-gray-700 block mb-2">
        {phone.resumed ? 'Enter the OTP already sent to this number' : 'Enter OTP'}
      </label>

      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Enter OTP"
        maxLength="6"
        readOnly={busy}
        value={otp}
        onChange={(e) =>
          setOtp(e.target.value.replace(/\D/g, ""))
        }
        placeholder="Enter OTP"
        className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-4 text-center text-2xl tracking-[10px] outline-none text-gray-700 mb-6"
      />

      {/* RESEND */}
      <div className="flex justify-between items-center mb-6">
        <button
          type="button"
          disabled={busy}
          onClick={resetPhone}
          className="text-sm text-gray-500 font-semibold"
        >
          Change Number
        </button>

        {timer > 0 ? (
          <span className="text-sm text-orange-500 font-bold">
            Resend in {String(Math.floor(timer / 60)).padStart(2, '0')}:{String(timer % 60).padStart(2, '0')}
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => submitPhone(true)}
            className="text-sm text-orange-500 font-bold"
          >
            Resend OTP
          </button>
        )}
      </div>
    </>
  );
}
