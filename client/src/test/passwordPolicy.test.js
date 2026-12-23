import {describe,it,expect} from 'vitest';
import {passwordError} from '../../../shared/passwordPolicy.js';
import {registerSchema,resetPasswordSchema,changePasswordSchema} from '../../../server/src/validators/auth.validator.js';
describe('Approved password policy',()=>{
 it.each([7,8,50,51])('all entry points enforce length %i',length=>{
  const password='a'.repeat(length-1)+'1',valid=length>=8&&length<=50;
  expect(!passwordError(password)).toBe(valid);
  expect(registerSchema.safeParse({email:'qa@example.com',fullName:'Nguyễn QA',password}).success).toBe(valid);
  expect(resetPasswordSchema.safeParse({token:'a'.repeat(64),password}).success).toBe(valid);
  expect(changePasswordSchema.safeParse({currentPassword:'legacy',newPassword:password}).success).toBe(valid);
 });
 it.each(['abcdefgh','12345678','        '])('rejects password without both letters and digits %p',password=>{
  expect(passwordError(password)).toBeTruthy();
  expect(registerSchema.safeParse({email:'qa@example.com',fullName:'Nguyễn QA',password}).success).toBe(false);
 });
});
