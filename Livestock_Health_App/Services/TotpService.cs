using System.Security.Cryptography;
using System.Text;

namespace Livestock_Health_App.Services
{
    public static class TotpService
    {
        private const string Base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        private const int StepSeconds = 30;
        private const int Digits = 6;

        public static string GenerateSecret(int byteLength = 20)
        {
            var bytes = RandomNumberGenerator.GetBytes(byteLength);
            return ToBase32(bytes);
        }

        public static string BuildOtpAuthUri(string issuer, string accountEmail, string secret)
        {
            return $"otpauth://totp/{Uri.EscapeDataString(issuer)}:{Uri.EscapeDataString(accountEmail)}?secret={secret}&issuer={Uri.EscapeDataString(issuer)}&digits={Digits}&period={StepSeconds}";
        }

        public static bool VerifyCode(string secret, string code, int allowedWindowSteps = 1)
        {
            if (string.IsNullOrWhiteSpace(secret) || string.IsNullOrWhiteSpace(code))
                return false;

            var normalized = code.Trim().Replace(" ", "").Replace("-", "");
            if (normalized.Length != Digits || !normalized.All(char.IsDigit))
                return false;

            var key = FromBase32(secret);
            var currentStep = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / StepSeconds;

            for (int offset = -allowedWindowSteps; offset <= allowedWindowSteps; offset++)
            {
                var expected = ComputeTotp(key, currentStep + offset);
                if (CryptographicOperations.FixedTimeEquals(
                    Encoding.ASCII.GetBytes(expected),
                    Encoding.ASCII.GetBytes(normalized)))
                {
                    return true;
                }
            }
            return false;
        }

        public static List<string> GenerateRecoveryCodes(int count = 8)
        {
            var codes = new List<string>(count);
            for (int i = 0; i < count; i++)
            {
                var bytes = RandomNumberGenerator.GetBytes(5);
                var raw = Convert.ToHexString(bytes);
                codes.Add($"{raw[..5]}-{raw[5..]}");
            }
            return codes;
        }

        private static string ComputeTotp(byte[] key, long counter)
        {
            var counterBytes = BitConverter.GetBytes(counter);
            if (BitConverter.IsLittleEndian)
                Array.Reverse(counterBytes);

            using var hmac = new HMACSHA1(key);
            var hash = hmac.ComputeHash(counterBytes);
            int offset = hash[^1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                       | ((hash[offset + 1] & 0xFF) << 16)
                       | ((hash[offset + 2] & 0xFF) << 8)
                       | (hash[offset + 3] & 0xFF);
            int otp = binary % 1_000_000;
            return otp.ToString("D6");
        }

        private static string ToBase32(byte[] data)
        {
            var sb = new StringBuilder((data.Length * 8 + 4) / 5);
            int buffer = data[0];
            int next = 1;
            int bitsLeft = 8;

            while (bitsLeft > 0 || next < data.Length)
            {
                if (bitsLeft < 5)
                {
                    if (next < data.Length)
                    {
                        buffer = (buffer << 8) | data[next++];
                        bitsLeft += 8;
                    }
                    else
                    {
                        int pad = 5 - bitsLeft;
                        buffer <<= pad;
                        bitsLeft += pad;
                    }
                }
                int index = (buffer >> (bitsLeft - 5)) & 0x1F;
                bitsLeft -= 5;
                sb.Append(Base32Alphabet[index]);
            }
            return sb.ToString();
        }

        private static byte[] FromBase32(string base32)
        {
            var clean = base32.Trim().TrimEnd('=').ToUpperInvariant();
            var output = new List<byte>(clean.Length * 5 / 8);
            int buffer = 0;
            int bitsLeft = 0;

            foreach (char c in clean)
            {
                int val = Base32Alphabet.IndexOf(c);
                if (val < 0) continue;
                buffer = (buffer << 5) | val;
                bitsLeft += 5;
                if (bitsLeft >= 8)
                {
                    output.Add((byte)((buffer >> (bitsLeft - 8)) & 0xFF));
                    bitsLeft -= 8;
                }
            }
            return output.ToArray();
        }
    }
}
